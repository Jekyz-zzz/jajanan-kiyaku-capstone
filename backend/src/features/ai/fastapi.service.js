import { env } from '../../shared/env.js';
import { AppError } from '../../shared/errors.js';

const statuses = new Set(['answered', 'out_of_scope', 'needs_clarification', 'no_data']);

export async function askFastApi(input, authorization, deps = {}) {
  const unavailable = () => new AppError(503, 'ERR_AI_002',
    'Asisten keuangan sedang tidak tersedia. Angka tetap bisa dilihat di Laporan Harian.');
  const url = deps.fastApiUrl ?? env.FASTAPI_CHAT_URL;
  const token = deps.fastApiToken ?? env.FASTAPI_SERVICE_TOKEN;
  if (!url || !token || !authorization) throw unavailable();
  try {
    const upstream = await (deps.fastApiFetch ?? fetch)(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/json', Authorization: authorization, 'X-Kiyaku-Service-Token': token },
      body: JSON.stringify({
        question: input.question, source: 'express', report_date: input.date, outlet_id: input.outletId,
      }),
    });
    if (!upstream.ok) throw unavailable();
    const data = await upstream.json();
    if (typeof data?.answer !== 'string' || !data.answer.trim() || !statuses.has(data.status) ||
        (['answered', 'no_data'].includes(data.status) && data.source !== 'express')) {
      throw unavailable();
    }
    return { ...data, contextSummary: null };
  } catch {
    throw unavailable();
  }
}
