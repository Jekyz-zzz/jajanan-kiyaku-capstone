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

export const CorrectionRequestIdParamSchema = z.object({
  id: BigIntIdSchema,
});

export const ListCorrectionRequestsQuerySchema = z.object({
  outletId: BigIntIdSchema.optional(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'EXECUTED']).optional(),
  originalTransactionId: BigIntIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const SaleReplacementPayloadSchema = z
  .object({
    transactionType: z.literal('SALE').default('SALE'),
    salesChannelId: BigIntIdSchema,
    items: z
      .array(
        z
          .object({
            productId: BigIntIdSchema,
            quantity: PositiveQuantitySchema,
            customComponentIds: z.array(BigIntIdSchema).default([]),
          })
          .strict()
      )
      .min(1),
    shippingFee: NonNegativeMoneySchema.default('0.00'),
    shippingSubsidy: NonNegativeMoneySchema.default('0.00'),
    platformFee: NonNegativeMoneySchema.default('0.00'),
    paymentMethodId: BigIntIdSchema,
    accountId: BigIntIdSchema,
    cashSessionId: BigIntIdSchema.optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

export const ExpenseReplacementPayloadSchema = z
  .object({
    transactionType: z.literal('EXPENSE'),
    expenseCategoryId: BigIntIdSchema,
    fundingSource: z.enum(['INTERNAL', 'EXTERNAL']),
    sourceAccountId: BigIntIdSchema.optional(),
    amount: PositiveMoneySchema,
    cashSessionId: BigIntIdSchema.optional(),
    notes: z.string().trim().max(1000).optional(),
    fundingSourceLabel: z.string().trim().max(150).optional(),
    externalReference: z.string().trim().max(150).optional(),
  })
  .strict();

export const CreateCorrectionRequestSchema = z
  .object({
    reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(1000),
    proposedPayload: z.union([SaleReplacementPayloadSchema, ExpenseReplacementPayloadSchema]),
  })
  .strict();

export const ApproveCorrectionRequestSchema = z
  .object({
    reviewNotes: z.string().trim().max(1000).optional(),
    replacementCashSessionId: BigIntIdSchema.optional(),
  })
  .strict();

export const RejectCorrectionRequestSchema = z
  .object({
    reviewNotes: z.string().trim().min(3, 'Review notes are required').max(1000),
  })
  .strict();
