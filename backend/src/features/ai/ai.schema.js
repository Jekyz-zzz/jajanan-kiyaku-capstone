import { z } from 'zod';

export const AskAiSchema = z
  .object({
    question: z.string().trim().min(2).max(500),
    topic: z.enum(['daily', 'hpp_and_balance']).optional(),
    date: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
      .optional(),
    outletId: z.string().trim().regex(/^[1-9]\d*$/, 'Invalid BIGINT id').optional(),
  })
  .strict();
