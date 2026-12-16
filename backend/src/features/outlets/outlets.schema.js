import { z } from 'zod';

const OptionalBooleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((val) => val === 'true')
  .optional();

export const OutletIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Outlet ID must be a positive integer')
    .refine((val) => /^\d+$/.test(val) && BigInt(val) > 0n, 'Outlet ID must be greater than 0'),
});

export const OutletsQuerySchema = z
  .object({
    isActive: OptionalBooleanQuerySchema,
    outletType: z.enum(['CENTRAL', 'BRANCH']).optional(),
  })
  .strict();

export const CreateOutletSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/, 'Code must contain only letters, numbers, hyphens, or underscores')
      .optional(),
    name: z.string().trim().min(2, 'Outlet name must be at least 2 characters').max(150),
    outletType: z.enum(['CENTRAL', 'BRANCH']).default('BRANCH'),
    address: z.string().trim().max(500).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const UpdateOutletSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/, 'Code must contain only letters, numbers, hyphens, or underscores')
      .optional(),
    name: z.string().trim().min(2, 'Outlet name must be at least 2 characters').max(150).optional(),
    outletType: z.enum(['CENTRAL', 'BRANCH']).optional(),
    address: z.string().trim().max(500).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field must be provided');

export const UpdateOutletStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();
