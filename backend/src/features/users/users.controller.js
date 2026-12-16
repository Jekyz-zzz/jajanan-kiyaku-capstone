import { ValidationError } from '../../shared/errors.js';
import {
  ListUsersQuerySchema,
  UserIdParamSchema,
  UserOutletParamsSchema,
} from './users.schema.js';
import {
  assignOutletToUser,
  createUserAccount,
  getUserDetail,
  listUsers,
  removeUserOutletAssignment,
  setOutletAdminFlag,
  updateUserStatus,
} from './users.service.js';
import { usersRepository } from './users.repository.js';

function parseSchema(schema, input) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'params'}: ${issue.message}`)
      .join('; ');
    throw new ValidationError(details);
  }
  return parsed.data;
}

export function createUsersControllers(repo = usersRepository) {
  return {
    async list(req, res, next) {
      try {
        const filters = parseSchema(ListUsersQuerySchema, req.query);
        const result = await listUsers(filters, repo);
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    },

    async getById(req, res, next) {
      try {
        const { id } = parseSchema(UserIdParamSchema, req.params);
        const user = await getUserDetail(id, repo);
        res.status(200).json({ success: true, data: user });
      } catch (err) {
        next(err);
      }
    },

    async create(req, res, next) {
      try {
        const user = await createUserAccount(req.body, repo);
        res.status(201).json({ success: true, data: user });
      } catch (err) {
        next(err);
      }
    },

    async updateStatus(req, res, next) {
      try {
        const { id } = parseSchema(UserIdParamSchema, req.params);
        const user = await updateUserStatus(id, req.body.isActive, repo);
        res.status(200).json({ success: true, data: user });
      } catch (err) {
        next(err);
      }
    },

    async assignOutlet(req, res, next) {
      try {
        const { id } = parseSchema(UserIdParamSchema, req.params);
        const user = await assignOutletToUser(id, req.body, repo);
        res.status(200).json({ success: true, data: user });
      } catch (err) {
        next(err);
      }
    },

    async updateOutletAdmin(req, res, next) {
      try {
        const { id, outletId } = parseSchema(UserOutletParamsSchema, req.params);
        const user = await setOutletAdminFlag(id, outletId, req.body.isOutletAdmin, repo);
        res.status(200).json({ success: true, data: user });
      } catch (err) {
        next(err);
      }
    },

    async removeOutlet(req, res, next) {
      try {
        const { id, outletId } = parseSchema(UserOutletParamsSchema, req.params);
        const user = await removeUserOutletAssignment(id, outletId, repo);
        res.status(200).json({ success: true, data: user });
      } catch (err) {
        next(err);
      }
    },
  };
}
