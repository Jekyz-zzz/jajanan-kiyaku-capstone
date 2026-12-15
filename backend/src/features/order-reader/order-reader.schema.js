import { z } from 'zod';

const BigIntIdSchema = z.string().trim().regex(/^[1-9]\d*$/, 'Invalid BIGINT id');

/** Batas dari API pembaca pesanan (maks. 1.000 karakter). */
export const MAX_TEXT_LENGTH = 1000;

export const BacaPesananSchema = z
  .object({
    text: z.string().trim().min(1, 'Teks pesanan kosong').max(MAX_TEXT_LENGTH),
    outletId: BigIntIdSchema.optional(),
  })
  .strict();

export const LogIdParamSchema = z.object({
  logId: BigIntIdSchema,
});

export const SimpanHasilFinalSchema = z
  .object({
    hasilFinal: z.record(z.string(), z.unknown()),
    notaId: BigIntIdSchema.optional(),
  })
  .strict();
