import { env } from '../../shared/env.js';
import { AppError, ForbiddenError } from '../../shared/errors.js';
import {
  getDailyReport,
  getFinancialReport,
  getProductHppReport,
} from '../reports/reports.service.js';

/**
 * Ask the external Gemini API financial assistant grounded in authorized store reports.
 * @param {string} question
 * @param {{ user?: { role?: string }, date?: string, outletId?: string, reportsRepo?: any, fetchImpl?: typeof fetch, apiKey?: string, model?: string }} [deps]
 */
export async function askFinancialAssistant(question, deps = {}) {
  if (deps.user && deps.user.role !== 'ADMIN_PUSAT') {
    throw new ForbiddenError('Only ADMIN_PUSAT can access the AI Assistant');
  }

  const apiKey = deps.apiKey ?? env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AppError(503, 'ERR_AI_001', 'AI Assistant is not configured');
  }

  const repo = deps.reportsRepo;
  const dailyReport = await getDailyReport(
    { date: deps.date, outletId: deps.outletId },
    repo,
    deps.user ?? { role: 'ADMIN_PUSAT' }
  );
  const productsHpp = await getProductHppReport(repo);

  let financialSummary = null;
  if (repo && typeof repo.getFinancialReport === 'function') {
    const fin = await getFinancialReport({ outletId: deps.outletId }, repo);
    financialSummary = {
      balances: fin.balances,
      cashFlowSummary: fin.cashFlowSummary,
    };
  }

  const contextPayload = {
    dailyReport: {
      date: dailyReport.date,
      outletId: dailyReport.outletId,
      totalIncome: dailyReport.totalIncome,
      totalIncomeExact: dailyReport.totalIncomeExact,
      totalExpense: dailyReport.totalExpense,
      totalExpenseExact: dailyReport.totalExpenseExact,
      netProfit: dailyReport.netProfit,
      recentDiscrepancies: (dailyReport.discrepancyHistory || []).slice(0, 5),
    },
    ...(financialSummary ? { financialSummary } : {}),
    productsHpp: productsHpp.map((p) => ({
      name: p.name,
      sellingPrice: p.sellingPrice,
      hppCost: p.hppCost,
      marginAmount: p.marginAmount,
      marginPercent: p.marginPercent,
    })),
  };

  const prompt = [
    'You are the financial assistant for UMKM Jajanan Kiyaku.',
    'Answer concisely based ONLY on the recorded JSON data below.',
    'If the requested metric or period is not present in the JSON data, state clearly that the data is not available. Do NOT fabricate numbers.',
    `Data: ${JSON.stringify(contextPayload)}`,
    `Owner question: ${question}`,
  ].join('\n');

  const fetchImpl = deps.fetchImpl || fetch;
  const model = deps.model || 'gemini-3.5-flash-lite';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  let response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new AppError(502, 'ERR_AI_002', 'External AI service is unavailable or timed out');
  }

  if (!response.ok) {
    throw new AppError(502, 'ERR_AI_002', 'External AI service returned an error');
  }

  const body = await response.json();
  const answer = body?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!answer) {
    throw new AppError(502, 'ERR_AI_002', 'External AI service returned an empty response');
  }

  return {
    answer,
    contextSummary: {
      date: dailyReport.date,
      outletId: dailyReport.outletId,
      totalIncome: dailyReport.totalIncome,
      totalExpense: dailyReport.totalExpense,
      netProfit: dailyReport.netProfit,
    },
  };
}
