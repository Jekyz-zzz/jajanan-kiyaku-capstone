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

export const ProductIdParamSchema = z.object({
  id: PositiveBigIntStringSchema,
});

const NonNegativeMoneySchema = z
  .union([
    z.number().finite().nonnegative('Price must be non-negative'),
    z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Invalid non-negative price'),
  ])
  .transform((val) => (typeof val === 'string' ? Number(val).toFixed(2) : val.toFixed(2)));

const ProductPriceItemSchema = z
  .object({
    salesChannelCode: z.string().trim().min(1).max(30),
    price: NonNegativeMoneySchema,
  })
  .strict();

export const ProductsQuerySchema = z
  .object({
    isActive: OptionalBooleanQuerySchema,
    categoryId: PositiveBigIntStringSchema.optional(),
    search: z.string().trim().max(150).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();

export const ProductItemTypeSchema = z.enum(['MENU', 'TOPPING', 'TAMBAHAN']);

export const ProductVariantSchema = z
  .string()
  .trim()
  .min(1, 'Variant cannot be empty')
  .max(150, 'Variant must be at most 150 characters')
  .nullable();

export const CreateProductSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(2)
      .max(50)
      .regex(/^[A-Za-z0-9_-]+$/, 'SKU must contain only letters, numbers, hyphens, or underscores')
      .optional(),
    name: z.string().trim().min(1, 'Product name is required').max(150),
    categoryId: PositiveBigIntStringSchema.optional(),
    categoryName: z.string().trim().min(1).max(100).optional(),
    unit: z.string().trim().min(1).max(30).default('pcs'),
    hppMethod: z.enum(['FIXED', 'CUSTOM']).default('FIXED'),
    itemType: ProductItemTypeSchema.default('MENU'),
    variant: ProductVariantSchema.optional(),
    isActive: z.boolean().optional(),
    prices: z.array(ProductPriceItemSchema).optional(),
    outletIds: z.array(PositiveBigIntStringSchema).optional(),
  })
  .strict();

export const UpdateProductSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(2)
      .max(50)
      .regex(/^[A-Za-z0-9_-]+$/, 'SKU must contain only letters, numbers, hyphens, or underscores')
      .optional(),
    name: z.string().trim().min(1).max(150).optional(),
    categoryId: PositiveBigIntStringSchema.nullable().optional(),
    categoryName: z.string().trim().min(1).max(100).optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    hppMethod: z.enum(['FIXED', 'CUSTOM']).optional(),
    itemType: ProductItemTypeSchema.optional(),
    variant: ProductVariantSchema.optional(),
    isActive: z.boolean().optional(),
    prices: z.array(ProductPriceItemSchema).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field must be provided');

export const UpdateProductStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export const UpsertProductPricesSchema = z
  .object({
    prices: z.array(ProductPriceItemSchema).min(1, 'At least one channel price is required'),
  })
  .strict();
