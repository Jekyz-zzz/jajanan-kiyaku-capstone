import { z } from 'zod';

const BigIntIdSchema = z.string().trim().regex(/^[1-9]\d*$/, 'Invalid BIGINT id');

const MAX_RANGE_DAYS = 366;

export function getTodayJakartaDate() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function isValidIsoCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const IsoDateSchema = z
  .string()
  .trim()
  .refine(isValidIsoCalendarDate, 'Date must be a valid calendar date in YYYY-MM-DD format');

function resolveAndValidateDateRange(data, ctx) {
  const today = getTodayJakartaDate();
  const endDate = data.endDate ?? today;
  const startDate = data.startDate ?? `${endDate.slice(0, 7)}-01`;

  if (startDate > endDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['startDate'],
      message: 'startDate must be less than or equal to endDate',
    });
    return z.NEVER;
  }

  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  const inclusiveDays = Math.floor((endMs - startMs) / 86_400_000) + 1;

  if (inclusiveDays > MAX_RANGE_DAYS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['endDate'],
      message: `Date range cannot exceed ${MAX_RANGE_DAYS} days`,
    });
    return z.NEVER;
  }

  return {
    ...data,
    startDate,
    endDate,
  };
}

export const AnalyticsDateRangeQuerySchema = z
  .object({
    startDate: IsoDateSchema.optional(),
    endDate: IsoDateSchema.optional(),
    outletId: BigIntIdSchema.optional(),
  })
  .transform(resolveAndValidateDateRange);

export const AnalyticsProductsQuerySchema = z
  .object({
    startDate: IsoDateSchema.optional(),
    endDate: IsoDateSchema.optional(),
    outletId: BigIntIdSchema.optional(),
    salesChannelId: BigIntIdSchema.optional(),
    itemType: z.string().trim().min(1).max(40).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .transform(resolveAndValidateDateRange);
