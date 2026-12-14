import { z } from 'zod';

const OptionalBooleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((val) => val === 'true')
  .optional();

export const IngredientIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Ingredient ID must be a positive integer')
    .refine((val) => /^\d+$/.test(val) && BigInt(val) > 0n, 'Ingredient ID must be greater than 0'),
});

const NonNegativeUnitCostSchema = z
  .union([
    z.number().finite().nonnegative('latestUnitCost must be non-negative'),
    z.string().trim().regex(/^\d+(\.\d{1,4})?$/, 'Invalid non-negative unit cost'),
  ])
  .transform((val) => (typeof val === 'string' ? Number(val).toFixed(4) : val.toFixed(4)));

export const IngredientsQuerySchema = z
  .object({
    isActive: OptionalBooleanQuerySchema,
    search: z.string().trim().max(150).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();

export const CreateIngredientSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(50)
      .regex(/^[A-Za-z0-9_-]+$/, 'Code must contain only letters, numbers, hyphens, or underscores')
      .optional(),
    name: z.string().trim().min(1, 'Ingredient name is required').max(150),
    unit: z.string().trim().min(1, 'Unit is required').max(30),
    latestUnitCost: NonNegativeUnitCostSchema.default('0.0000'),
    isActive: z.boolean().optional(),
  })
  .strict();

export const UpdateIngredientSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(50)
      .regex(/^[A-Za-z0-9_-]+$/, 'Code must contain only letters, numbers, hyphens, or underscores')
      .optional(),
    name: z.string().trim().min(1, 'Ingredient name is required').max(150).optional(),
    unit: z.string().trim().min(1, 'Unit is required').max(30).optional(),
    latestUnitCost: NonNegativeUnitCostSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field must be provided');
