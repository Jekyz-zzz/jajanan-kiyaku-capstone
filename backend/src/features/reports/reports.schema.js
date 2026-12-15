import { z } from 'zod';

const BigIntIdSchema = z.string().trim().regex(/^[1-9]\d*$/, 'Invalid BIGINT id');

const IsoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

export const DateRangeOutletQuerySchema = z.object({
  startDate: IsoDateSchema.optional(),
  endDate: IsoDateSchema.optional(),
  outletId: BigIntIdSchema.optional(),
});

export const DailyReportQuerySchema = z.object({
  date: IsoDateSchema.optional(),
  outletId: BigIntIdSchema.optional(),
});

export const SalesReportQuerySchema = z.object({
  startDate: IsoDateSchema.optional(),
  endDate: IsoDateSchema.optional(),
  outletId: BigIntIdSchema.optional(),
  salesChannelId: BigIntIdSchema.optional(),
  paymentMethodId: BigIntIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const ExpensesReportQuerySchema = z.object({
  startDate: IsoDateSchema.optional(),
  endDate: IsoDateSchema.optional(),
  outletId: BigIntIdSchema.optional(),
  expenseCategoryId: BigIntIdSchema.optional(),
  fundingSource: z.enum(['INTERNAL', 'EXTERNAL']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const FinancialReportQuerySchema = z.object({
  startDate: IsoDateSchema.optional(),
  endDate: IsoDateSchema.optional(),
  outletId: BigIntIdSchema.optional(),
  accountId: BigIntIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
