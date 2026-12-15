import { z } from 'zod';

const OptionalBooleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((val) => val === 'true')
  .optional();

const PositiveBigIntStringSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, 'ID must be a positive integer')
  .refine((val) => /^\d+$/.test(val) && BigInt(val) > 0n, 'ID must be greater than 0');

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export const ProductIdParamSchema = z.object({
  id: PositiveBigIntStringSchema,
});

export const ProductRecipeParamsSchema = z.object({
  id: PositiveBigIntStringSchema,
  recipeId: PositiveBigIntStringSchema,
});

export const CustomComponentsQuerySchema = z
  .object({
    isActive: OptionalBooleanQuerySchema,
  })
  .strict();

const NonNegativeMoneySchema = z
  .union([
    z.number().finite().nonnegative('Amount must be non-negative'),
    z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Invalid non-negative money amount'),
  ])
  .transform((val) => (typeof val === 'string' ? Number(val).toFixed(2) : val.toFixed(2)));

export const ProductHppQuerySchema = z
  .object({
    date: z
      .string()
      .trim()
      .refine(isValidIsoDate, 'date must be a valid YYYY-MM-DD calendar date')
      .optional(),
  })
  .strict();

export const UpdateRecipeOverheadSchema = z
  .object({
    batchPackagingCost: NonNegativeMoneySchema.optional(),
    batchOperationalCost: NonNegativeMoneySchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one overhead field must be provided');

const PositiveDecimalStringSchema = z
  .union([
    z.number().finite().positive('Quantity must be greater than 0'),
    z.string().trim().regex(/^\d+(\.\d{1,4})?$/, 'Invalid positive quantity'),
  ])
  .transform((val) => {
    const num = typeof val === 'string' ? Number(val) : val;
    if (!Number.isFinite(num) || num <= 0) {
      throw new Error('Quantity must be greater than 0');
    }
    return num.toFixed(4);
  });

const PositiveYieldSchema = z
  .union([
    z.number().finite().positive('yieldQuantity must be greater than 0'),
    z.string().trim().regex(/^\d+(\.\d{1,3})?$/, 'Invalid yield quantity'),
  ])
  .transform((val) => {
    const num = typeof val === 'string' ? Number(val) : val;
    if (!Number.isFinite(num) || num <= 0) {
      throw new Error('yieldQuantity must be greater than 0');
    }
    return num.toFixed(3);
  });

export const SaveActiveRecipeSchema = z
  .object({
    yieldQuantity: PositiveYieldSchema.default('1.000'),
    yieldUnit: z.string().trim().min(1).max(30).default('pcs'),
    batchPackagingCost: NonNegativeMoneySchema.default('0.00'),
    batchOperationalCost: NonNegativeMoneySchema.default('0.00'),
    items: z
      .array(
        z
          .object({
            ingredientId: PositiveBigIntStringSchema,
            quantity: PositiveDecimalStringSchema,
            unit: z.string().trim().min(1).max(30),
          })
          .strict()
      )
      .default([]),
  })
  .strict();

const NonNegativeUnitCostSchema = z
  .union([
    z.number().finite().nonnegative('unitCost must be non-negative'),
    z.string().trim().regex(/^\d+(\.\d{1,4})?$/, 'Invalid non-negative unit cost'),
  ])
  .transform((val) => (typeof val === 'string' ? Number(val).toFixed(4) : val.toFixed(4)));

export const SyncCustomComponentsSchema = z
  .object({
    components: z.array(
      z
        .object({
          id: PositiveBigIntStringSchema.optional(),
          ingredientId: PositiveBigIntStringSchema.nullable().optional(),
          componentName: z.string().trim().min(1).max(150),
          unit: z.string().trim().min(1).max(30).default('pcs'),
          unitCost: NonNegativeUnitCostSchema.default('0.0000'),
          isActive: z.boolean().default(true),
          sortOrder: z.coerce.number().int().min(0).default(0),
        })
        .strict()
    ),
  })
  .strict();
