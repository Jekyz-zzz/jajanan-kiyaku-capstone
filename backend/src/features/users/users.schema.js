import { z } from 'zod';

const BigIntIdSchema = z.string().trim().regex(/^[1-9]\d*$/, 'Invalid BIGINT id');

export const UserIdParamSchema = z.object({
  id: BigIntIdSchema,
});

export const UserOutletParamsSchema = z.object({
  id: BigIntIdSchema,
  outletId: BigIntIdSchema,
});

export const ListUsersQuerySchema = z.object({
  role: z.enum(['ADMIN_PUSAT', 'KASIR']).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  outletId: BigIntIdSchema.optional(),
  search: z.string().trim().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const OutletAssignmentInputSchema = z
  .object({
    outletId: BigIntIdSchema,
    isOutletAdmin: z.boolean().default(false),
  })
  .strict();

export const CreateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(150),
    email: z.string().trim().email().max(255),
    password: z.string().min(8).max(128),
    roleCode: z.enum(['ADMIN_PUSAT', 'KASIR']),
    isActive: z.boolean().default(false),
    outlets: z.array(OutletAssignmentInputSchema).default([]),
  })
  .strict();

export const UpdateUserStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export const UpdateOutletAdminSchema = z
  .object({
    isOutletAdmin: z.boolean(),
  })
  .strict();
