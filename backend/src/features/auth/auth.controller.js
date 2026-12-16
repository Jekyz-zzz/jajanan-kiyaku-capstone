import jwt from 'jsonwebtoken';
import { resolveJwtSecret } from '../../shared/auth.middleware.js';
import { env, parseCorsOrigins } from '../../shared/env.js';
import { ForbiddenError } from '../../shared/errors.js';
import {
  ANALYTICS_SESSION_COOKIE,
  defaultAnalyticsSessionStore,
  isAllowedOrigin,
  parseCookies,
} from './analytics-session.js';
import { authRepository } from './auth.repository.js';
import { loginUser } from './auth.service.js';

function resolveCookieOptions() {
  const sameSite = env.ANALYTICS_COOKIE_SAMESITE;
  const secure = env.NODE_ENV === 'production' || sameSite === 'none';
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/analytics',
    maxAge: env.ANALYTICS_SESSION_TTL_SECONDS * 1000,
  };
}

/**
 * Create Express controllers for authentication endpoints.
 * @param {{
 *   findUserByEmail?: Function,
 *   findUserOutlets?: Function,
 *   findUserAuthStatusById?: Function,
 *   analyticsSessionStore?: import('./analytics-session.js').AnalyticsSessionStore,
 *   jwtSecret?: string,
 * }} [deps]
 */
export function createAuthControllers(deps = {}) {
  const sessionStore = deps.analyticsSessionStore ?? defaultAnalyticsSessionStore;
  const findStatus = deps.findUserAuthStatusById ?? authRepository.findUserAuthStatusById;

  return {
    async login(req, res, next) {
      try {
        const result = await loginUser(req.body, deps);
        res.status(200).json({
          success: true,
          data: result,
        });
      } catch (err) {
        next(err);
      }
    },

    me(req, res) {
      res.status(200).json({
        success: true,
        data: req.user,
      });
    },

    async createAnalyticsSession(req, res, next) {
      try {
        const requestOrigin = req.headers.origin;
        if (requestOrigin !== undefined) {
          const allowedOrigins = new Set(parseCorsOrigins(env.CORS_ORIGINS).filter((o) => o && o !== '*'));
          if (!isAllowedOrigin(requestOrigin, allowedOrigins)) {
            throw new ForbiddenError('Origin is not allowed for analytics session exchange');
          }
        }

        const userStatus = await findStatus(req.user.id);
        if (!userStatus || userStatus.isActive !== true || userStatus.roleCode !== 'ADMIN_PUSAT') {
          throw new ForbiddenError('Active Admin Pusat account is required');
        }

        const session = sessionStore.createSession({
          userId: req.user.id,
          role: 'ADMIN_PUSAT',
        });

        res.cookie(ANALYTICS_SESSION_COOKIE, session.sessionId, resolveCookieOptions());
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).json({
          success: true,
          data: {
            gatewayPath: '/analytics/',
            expiresAt: new Date(session.expiresAt).toISOString(),
          },
        });
      } catch (err) {
        next(err);
      }
    },

    revokeAnalyticsSession(req, res, next) {
      try {
        const allowedOrigins = new Set(parseCorsOrigins(env.CORS_ORIGINS).filter((o) => o && o !== '*'));
        if (!isAllowedOrigin(req.headers?.origin, allowedOrigins)) {
          throw new ForbiddenError('Valid allowlisted Origin is required for analytics logout');
        }

        const cookies = parseCookies(req.headers?.cookie);
        const sid = cookies[ANALYTICS_SESSION_COOKIE];
        if (sid) {
          sessionStore.revokeSession(sid);
        }

        const authHeader = req.headers?.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
          const token = authHeader.slice(7).trim();
          if (token) {
            try {
              const payload = jwt.verify(token, resolveJwtSecret(deps.jwtSecret));
              if (payload && typeof payload === 'object' && payload.sub) {
                sessionStore.revokeByUserId(String(payload.sub));
              }
            } catch {
              // Ignore invalid/expired Bearer token on logout; cookie revocation already attempted
            }
          }
        }

        const opts = resolveCookieOptions();
        res.clearCookie(ANALYTICS_SESSION_COOKIE, {
          httpOnly: opts.httpOnly,
          secure: opts.secure,
          sameSite: opts.sameSite,
          path: opts.path,
        });
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).json({
          success: true,
          data: { revoked: true },
        });
      } catch (err) {
        next(err);
      }
    },
  };
}
