import { z } from 'zod';

const BigIntIdSchema = z.string().trim().regex(/^[1-9]\d*$/, 'Invalid BIGINT id');

const MoneyInputSchema = z
  .union([
    z.number().finite().nonnegative('Amount must be non-negative'),
    z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Invalid non-negative money amount'),
  ])
  .transform((val) => (typeof val === 'string' ? Number(val).toFixed(2) : val.toFixed(2)));

export const CashSessionIdParamSchema = z.object({
  id: BigIntIdSchema,
});

export const CurrentCashSessionQuerySchema = z.object({
  outletId: BigIntIdSchema,
});

export const ListCashSessionsQuerySchema = z.object({
  outletId: BigIntIdSchema.optional(),
  status: z.enum(['OPEN', 'CLOSED']).optional(),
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

export const OpenCashSessionSchema = z
  .object({
    outletId: BigIntIdSchema,
    openingCash: MoneyInputSchema,
    openingQris: MoneyInputSchema.default('0.00'),
    openingNotes: z.string().trim().max(500).optional(),
  })
  .strict();

export const CloseCashSessionSchema = z
  .object({
    actualCash: MoneyInputSchema,
    actualQris: MoneyInputSchema,
    closingNotes: z.string().trim().max(500).optional(),
  })
  .strict();
