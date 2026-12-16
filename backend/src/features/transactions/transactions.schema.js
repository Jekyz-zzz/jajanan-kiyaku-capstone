import { z } from 'zod';

const BigIntIdSchema = z.string().trim().regex(/^[1-9]\d*$/, 'Invalid BIGINT id');

const NonNegativeMoneySchema = z
  .union([
    z.number().finite().nonnegative('Amount must be non-negative'),
    z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Invalid non-negative money amount'),
  ])
  .transform((val) => (typeof val === 'string' ? Number(val).toFixed(2) : val.toFixed(2)));

const PositiveMoneySchema = z
  .union([
    z.number().finite().positive('Amount must be greater than zero'),
    z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Invalid positive money amount'),
  ])
  .refine((val) => Number(val) > 0, 'Amount must be greater than zero')
  .transform((val) => (typeof val === 'string' ? Number(val).toFixed(2) : val.toFixed(2)));

const PositiveQuantitySchema = z
  .union([
    z.number().finite().positive('Quantity must be greater than zero'),
    z.string().trim().regex(/^\d+(\.\d{1,3})?$/, 'Invalid quantity'),
  ])
  .refine((val) => Number(val) > 0, 'Quantity must be greater than zero')
  .transform((val) => (typeof val === 'string' ? Number(val).toFixed(3) : val.toFixed(3)));

export const TransactionIdParamSchema = z.object({
  id: BigIntIdSchema,
});

export const ListTransactionsQuerySchema = z.object({
  outletId: BigIntIdSchema.optional(),
  cashSessionId: BigIntIdSchema.optional(),
  status: z.enum(['DRAFT', 'COMPLETED', 'CANCELLED']).optional(),
  transactionType: z.enum(['SALE', 'EXPENSE']).optional(),
  salesChannelId: BigIntIdSchema.optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid YYYY-MM-DD date')
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid YYYY-MM-DD date')
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const SaleItemInputSchema = z
  .object({
    productId: BigIntIdSchema,
    quantity: PositiveQuantitySchema,
    customComponentIds: z.array(BigIntIdSchema).default([]),
  })
  .strict();

export const CreateSaleSchema = z
  .object({
    outletId: BigIntIdSchema,
    cashSessionId: BigIntIdSchema,
    salesChannelId: BigIntIdSchema,
    items: z.array(SaleItemInputSchema).min(1),
    shippingFee: NonNegativeMoneySchema.default('0.00'),
    shippingSubsidy: NonNegativeMoneySchema.default('0.00'),
    platformFee: NonNegativeMoneySchema.default('0.00'),
    notes: z.string().trim().max(1000).optional(),
    transactionDate: z.string().datetime({ offset: true }).optional(),
  })
  .strict();

export const UpdateSaleSchema = z
  .object({
    salesChannelId: BigIntIdSchema.optional(),
    items: z.array(SaleItemInputSchema).min(1).optional(),
    shippingFee: NonNegativeMoneySchema.optional(),
    shippingSubsidy: NonNegativeMoneySchema.optional(),
    platformFee: NonNegativeMoneySchema.optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field must be provided');

export const CompleteSaleSchema = z
  .object({
    paymentMethodId: BigIntIdSchema,
    accountId: BigIntIdSchema,
    platformFee: NonNegativeMoneySchema.optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

export const CreateExpenseSchema = z
  .object({
    outletId: BigIntIdSchema,
    cashSessionId: BigIntIdSchema.optional(),
    expenseCategoryId: BigIntIdSchema,
    fundingSource: z.enum(['INTERNAL', 'EXTERNAL']),
    sourceAccountId: BigIntIdSchema.optional(),
    amount: PositiveMoneySchema,
    notes: z.string().trim().max(1000).optional(),
    fundingSourceLabel: z.string().trim().max(150).optional(),
    externalReference: z.string().trim().max(150).optional(),
    transactionDate: z.string().datetime({ offset: true }).optional(),
  })
  .strict();

export const UpdateExpenseSchema = z
  .object({
    expenseCategoryId: BigIntIdSchema.optional(),
    fundingSource: z.enum(['INTERNAL', 'EXTERNAL']).optional(),
    sourceAccountId: BigIntIdSchema.nullable().optional(),
    amount: PositiveMoneySchema.optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    fundingSourceLabel: z.string().trim().max(150).nullable().optional(),
    externalReference: z.string().trim().max(150).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field must be provided');
