import { z } from 'zod';

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export const AccountIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Account ID must be a positive integer')
    .refine((val) => /^\d+$/.test(val) && BigInt(val) > 0n, 'Account ID must be greater than 0'),
});

export const AccountMutationsQuerySchema = z
  .object({
    startDate: z
      .string()
      .trim()
      .refine(isValidIsoDate, 'startDate must be a valid YYYY-MM-DD date')
      .optional(),
    endDate: z
      .string()
      .trim()
      .refine(isValidIsoDate, 'endDate must be a valid YYYY-MM-DD date')
      .optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'startDate must be less than or equal to endDate',
        path: ['startDate'],
      });
    }
  });
