import { env } from '../../shared/env.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { logger } from '../../shared/logger.js';
import { assertOutletAccess } from '../../shared/outlet-access.js';
import { orderReaderRepository } from './order-reader.repository.js';

export const ORDER_READER_TIMEOUT_MS = 5000;

function aiUnavailable() {
  return new AppError(503, 'AI_TIDAK_TERSEDIA', 'Silakan input manual');
}

function toMoney(value) {
  return Math.round(value * 100) / 100;
}

function parsePrice(raw) {
  if (raw === null || raw === undefined) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/**
 * Convert DB menu rows into the order-reader API `menu` payload.
 * @param {Array<{ id: string, nama: string, jenis: string, kelompok: string | null, varian: string | null, harga: string | null }>} rows
 */
export function toMenuPayload(rows) {
  return rows.map((row) => {
    const harga = parsePrice(row.harga);
    return {
      id: String(row.id),
      nama: row.nama,
      jenis: row.jenis,
      kelompok: row.kelompok ?? '',
      harga: harga === null ? null : Math.round(harga),
      varian: row.varian ?? '',
    };
  });
}

function isValidParseResponse(body) {
  return (
    body !== null &&
    typeof body === 'object' &&
    Array.isArray(body.items) &&
    Array.isArray(body.tidak_dikenali) &&
    typeof body.model_version === 'string' &&
    body.model_version.length > 0
  );
}

/**
 * Call the external order-reader API. Any failure (network, timeout, non-2xx,
 * malformed body) becomes 503 AI_TIDAK_TERSEDIA so the cashier falls back to manual input.
 * @param {string} text
 * @param {Array<object>} menu
 * @param {{ fetchImpl?: typeof fetch, url?: string, apiKey?: string, timeoutMs?: number }} [deps]
 */
export async function callOrderReader(text, menu, deps = {}) {
  const fetchImpl = deps.fetchImpl || fetch;
  const url = deps.url ?? env.ORDER_READER_URL;
  const apiKey = deps.apiKey ?? env.ORDER_READER_API_KEY;
  const timeoutMs = deps.timeoutMs ?? ORDER_READER_TIMEOUT_MS;

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers['X-API-Key'] = apiKey;

  let body;
  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text, menu }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      logger.warn({ statusCode: response.status }, 'Order reader API returned an error status');
      throw aiUnavailable();
    }
    body = await response.json();
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.warn({ errName: err?.name }, 'Order reader API is unavailable or timed out');
    throw aiUnavailable();
  }

  if (!isValidParseResponse(body)) {
    logger.warn('Order reader API returned a malformed response');
    throw aiUnavailable();
  }
  return body;
}

/**
 * Attach prices from the DB menu to the AI draft.
 *
 * - Item/topping with a known menu_id: harga from DB, subtotal = harga x jumlah.
 * - Item/topping without menu_id (or without a DB price): harga & subtotal null (diisi kasir).
 * - Seblak (MENU whose category also holds TOPPING products): harga = total toppingnya.
 * - Toppings/tambahan are counted per 1 porsi of their parent item, so
 *   item total = (harga + total topping) x jumlah, except seblak where total = subtotal.
 *
 * @param {{ items: Array<any>, tidak_dikenali: Array<any>, catatan_umum: string | null, model_version: string }} aiResult
 * @param {Array<{ id: string, jenis: string, kelompok: string | null, harga: string | null }>} menuRows
 */
export function hitungHarga(aiResult, menuRows) {
  const menuById = new Map(
    menuRows.map((row) => [
      String(row.id),
      { jenis: row.jenis, kelompok: row.kelompok ?? null, harga: parsePrice(row.harga) },
    ])
  );
  const kelompokDenganTopping = new Set(
    menuRows.filter((row) => row.jenis === 'TOPPING' && row.kelompok).map((row) => row.kelompok)
  );

  const lookupPrice = (menuId) => {
    if (menuId === null || menuId === undefined) return null;
    return menuById.get(String(menuId))?.harga ?? null;
  };

  let total = 0;
  let hargaBelumLengkap = false;

  const items = aiResult.items.map((item) => {
    const topping = (Array.isArray(item.topping) ? item.topping : []).map((t) => {
      const harga = lookupPrice(t.menu_id);
      return {
        ...t,
        harga,
        subtotal: harga === null ? null : toMoney(harga * t.jumlah),
      };
    });

    const toppingTotal = toMoney(topping.reduce((sum, t) => sum + (t.subtotal ?? 0), 0));
    const toppingLengkap = topping.every((t) => t.harga !== null);

    const product = item.menu_id === null || item.menu_id === undefined
      ? null
      : menuById.get(String(item.menu_id)) ?? null;
    const hargaDariTopping = Boolean(
      product && product.jenis === 'MENU' && product.kelompok && kelompokDenganTopping.has(product.kelompok)
    );

    let harga = null;
    if (hargaDariTopping) {
      harga = toppingTotal;
    } else if (product) {
      harga = product.harga;
    }

    const subtotal = harga === null ? null : toMoney(harga * item.jumlah);
    let itemTotal = null;
    if (harga !== null) {
      itemTotal = hargaDariTopping ? subtotal : toMoney((harga + toppingTotal) * item.jumlah);
    }

    const itemBelumLengkap = harga === null || !toppingLengkap;
    if (itemBelumLengkap) hargaBelumLengkap = true;
    if (itemTotal !== null) total += itemTotal;

    return {
      ...item,
      topping,
      harga,
      harga_dari_topping: hargaDariTopping,
      subtotal,
      total: itemTotal,
      harga_belum_lengkap: itemBelumLengkap,
    };
  });

  return {
    items,
    tidak_dikenali: aiResult.tidak_dikenali,
    catatan_umum: aiResult.catatan_umum ?? null,
    model_version: aiResult.model_version,
    total: toMoney(total),
    harga_belum_lengkap: hargaBelumLengkap,
  };
}

/**
 * Read a pasted order text into a priced draft (not saved to transactions).
 * @param {string | { text: string, outletId?: string }} input
 * @param {{ id: string, role?: string }} user
 * @param {typeof orderReaderRepository} [repo]
 * @param {{ fetchImpl?: typeof fetch, url?: string, apiKey?: string, timeoutMs?: number }} [aiDeps]
 * @param {object} [accessOpts]
 */
export async function bacaPesanan(input, user, repo = orderReaderRepository, aiDeps = {}, accessOpts = {}) {
  const text = typeof input === 'string' ? input : input.text;
  const outletId = typeof input === 'string' ? undefined : input.outletId;

  if (outletId) {
    if (typeof repo.findOutletById === 'function') {
      const outlet = await repo.findOutletById(outletId);
      if (!outlet || outlet.isActive !== true) {
        throw new NotFoundError('Outlet not found or inactive');
      }
    }
    await assertOutletAccess(user, outletId, accessOpts);
  }

  const menuRows = await repo.findActiveMenu({
    outletId,
    userId: String(user.id),
    role: user.role,
  });
  if (menuRows.length === 0) {
    throw new AppError(409, 'ERR_CONFLICT_001', 'No active products found; seed the menu catalog first');
  }

  const aiResult = await callOrderReader(text, toMenuPayload(menuRows), aiDeps);
  const draf = hitungHarga(aiResult, menuRows);

  const logId = await repo.insertLog({
    penggunaId: String(user.id),
    teksAsli: text,
    hasilAi: aiResult,
    versiModel: aiResult.model_version,
  });

  return { logId, draf };
}

/**
 * Save the cashier-corrected draft and (optionally) link it to its nota.
 * @param {string} logId
 * @param {{ hasilFinal: object, notaId?: string }} payload
 * @param {{ id: string, role: string }} user
 * @param {typeof orderReaderRepository} [repo]
 * @param {object} [accessOpts]
 */
export async function simpanHasilFinal(logId, payload, user, repo = orderReaderRepository, accessOpts = {}) {
  const log = await repo.findLogById(logId);
  if (!log) {
    throw new NotFoundError('Parse log not found');
  }
  if (user.role !== 'ADMIN_PUSAT' && log.penggunaId !== String(user.id)) {
    throw new ForbiddenError('Only the cashier who created this parse log may update it');
  }

  if (payload.notaId) {
    if (log.notaId && log.notaId !== payload.notaId) {
      throw new ConflictError('Parse log is already linked to another nota');
    }
    const nota = await repo.findTransactionById(payload.notaId);
    if (!nota) {
      throw new NotFoundError('Nota (transaction) not found');
    }
    if (nota.transactionTypeCode !== 'SALE') {
      throw new ValidationError('Nota must be a SALE transaction');
    }
    if (nota.status === 'CANCELLED') {
      throw new ConflictError('Nota has been cancelled');
    }
    if (nota.outletId) {
      await assertOutletAccess(user, nota.outletId, accessOpts);
    }
  }

  const updated = await repo.updateLogFinal({
    logId,
    hasilFinal: payload.hasilFinal,
    notaId: payload.notaId,
  });
  if (!updated) {
    throw new NotFoundError('Parse log not found');
  }
  return updated;
}
