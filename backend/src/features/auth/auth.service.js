import bcrypt from 'bcryptjs';
import { ForbiddenError, UnauthorizedError } from '../../shared/errors.js';
import { ALLOWED_AUTH_ROLES, signAccessToken } from '../../shared/auth.middleware.js';
import { authRepository } from './auth.repository.js';

const VALID_ROLE_SET = new Set(ALLOWED_AUTH_ROLES);

/**
 * Authenticate a user by email & password against Kiyaku users/roles/user_outlets and return a JWT token.
 * @param {{ email: string, password: string }} credentials
 * @param {{ findUserByEmail?: Function, findUserOutlets?: Function, jwtSecret?: string }} [deps]
 */
export async function loginUser(credentials, deps = {}) {
  const findUserByEmail = deps.findUserByEmail || authRepository.findUserByEmail;
  const findUserOutlets = deps.findUserOutlets || authRepository.findUserOutlets;

  const user = await findUserByEmail(credentials.email);
  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const isMatch = await bcrypt.compare(credentials.password, user.passwordHash);
  if (!isMatch) {
    throw new UnauthorizedError('Invalid email or password');
  }

  if (user.isActive !== true) {
    throw new ForbiddenError('User account is inactive');
  }

  if (!VALID_ROLE_SET.has(user.roleCode)) {
    throw new ForbiddenError('User role is not permitted');
  }

  const rawOutlets = (await findUserOutlets(String(user.id))) || [];
  const outlets = rawOutlets.map((outlet) => ({
    id: String(outlet.id),
    code: outlet.code,
    name: outlet.name,
    outletType: outlet.outletType,
  }));

  const safeUser = {
    id: String(user.id),
    name: user.name,
    email: user.email,
    role: user.roleCode,
    roleName: user.roleName ?? user.roleCode,
    isActive: true,
    outlets,
  };

  const token = signAccessToken(safeUser, { jwtSecret: deps.jwtSecret });

  return { token, user: safeUser };
}
