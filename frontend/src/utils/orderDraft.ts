import type { ProductItem } from '../data/productHppData';
import type { ChannelCategory, TransactionItem } from '../data/transactionStore';
import type { DrafPesanan } from '../services/api';
import { isProductSellableInPos, resolvePosUnitPrice } from './priceCalculator';

export const AI_UNAVAILABLE_MESSAGE = 'AI tidak tersedia, silakan input manual';

function toQuantity(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function joinReasons(...parts: Array<string | null | undefined | false>): string {
  return parts.filter((p): p is string => Boolean(p && p.trim())).join('; ');
}

function buildRow(args: {
  menuId: string | null;
  fallbackName: string;
  quantity: number;
  products: ProductItem[];
  channelCategory: ChannelCategory;
  flagged: boolean;
  reason?: string | null;
  notes?: string;
  /** Parent whose price comes from its toppings (seblak): stays at Rp0 to avoid double counting. */
  priceFromToppings?: boolean;
}): TransactionItem {
  const product =
    args.menuId !== null ? findProduct(args.products, args.menuId) : undefined;
  const sellable = product
    ? args.priceFromToppings
      ? product.isActive !== false
      : isProductSellableInPos(product, args.channelCategory)
    : false;

  if (!product || !sellable) {
    const why = !product
      ? args.menuId === null
        ? 'Tidak cocok dengan menu'
        : 'Menu tidak ditemukan di daftar produk'
      : 'Produk tidak aktif atau harganya Rp0 di POS';
    return {
      productId: '',
      productName: args.fallbackName,
      category: '',
      productKind: 'fixed',
      salesUnit: 'porsi',
      quantity: args.quantity,
      unitPrice: 0,
      unitHpp: 0,
      subtotalPrice: 0,
      subtotalHpp: 0,
      itemNotes: args.notes || undefined,
      aiReview: { reason: joinReasons(why, args.reason), unresolved: true },
    };
  }

  const unitPrice = args.priceFromToppings ? 0 : resolvePosUnitPrice(product, args.channelCategory);
  const unitHpp = args.priceFromToppings ? 0 : product.hpp;
  return {
    productId: product.id,
    productName: product.name,
    category: product.category,
    productKind: 'fixed',
    salesUnit: product.salesUnit || 'porsi',
    quantity: args.quantity,
    unitPrice,
    unitHpp,
    subtotalPrice: unitPrice * args.quantity,
    subtotalHpp: unitHpp * args.quantity,
    itemNotes: args.notes || undefined,
    aiReview: args.flagged
      ? { reason: args.reason || 'Perlu dicek kasir', unresolved: false }
      : undefined,
  };
}

function findProduct(products: ProductItem[], menuId: string): ProductItem | undefined {
  return products.find((p) => String(p.id) === String(menuId));
}

/**
 * Convert a priced draft from POST /pesanan/baca into cart rows.
 * Toppings become their own rows (quantity per portion x parent quantity).
 */
export function drafToCartItems(
  draf: DrafPesanan,
  products: ProductItem[],
  channelCategory: ChannelCategory
): TransactionItem[] {
  const rows: TransactionItem[] = [];

  for (const item of draf.items) {
    const quantity = toQuantity(item.jumlah);
    const name = item.nama || item.teks_asli || 'Item tidak dikenali';
    const notes = joinReasons(
      item.varian ? `Varian: ${item.varian}` : null,
      item.catatan
    );
    const missingMenu = item.menu_id === null || item.menu_id === undefined;

    rows.push(
      buildRow({
        menuId: missingMenu ? null : String(item.menu_id),
        fallbackName: name,
        quantity,
        products,
        channelCategory,
        flagged: Boolean(item.perlu_dicek) || missingMenu,
        reason: item.alasan_dicek,
        notes,
        priceFromToppings: Boolean(item.harga_dari_topping),
      })
    );

    for (const t of item.topping ?? []) {
      const tMissing = t.menu_id === null || t.menu_id === undefined;
      rows.push(
        buildRow({
          menuId: tMissing ? null : String(t.menu_id),
          fallbackName: t.nama || 'Topping tidak dikenali',
          quantity: toQuantity(t.jumlah) * quantity,
          products,
          channelCategory,
          flagged: Boolean(t.perlu_dicek) || tMissing,
          reason: t.alasan_dicek,
          notes: `Topping untuk ${name}`,
        })
      );
    }
  }

  return rows;
}

/** Final items payload for PATCH /pesanan/baca/:logId. */
export function buildHasilFinal(items: TransactionItem[], total: number): Record<string, unknown> {
  return {
    items: items.map((it) => ({
      menu_id: it.productId || null,
      nama: it.productName,
      jumlah: it.quantity,
      harga: it.unitPrice,
      catatan: it.itemNotes ?? null,
    })),
    total,
  };
}

export const PATCH_LINK_WARNING_MESSAGE =
  'Nota tersimpan, namun log baca pesanan gagal ditautkan ke nota.';

/**
 * Safely link an AI parse log to a saved nota with a bounded timeout.
 * Never throws and never retries automatically so a saved SALE is never
 * treated as failed or duplicated.
 */
export async function linkParseLogSafely(args: {
  logId: string;
  notaId: string;
  items: TransactionItem[];
  total: number;
  linkFn: (logId: string, payload: { hasilFinal: Record<string, unknown>; notaId?: string }) => Promise<unknown>;
  timeoutMs?: number;
}): Promise<{ linked: boolean; warning?: string }> {
  const timeoutMs = args.timeoutMs ?? 4000;
  let timerId: ReturnType<typeof setTimeout> | undefined;
  try {
    const payload = {
      hasilFinal: buildHasilFinal(args.items, args.total),
      notaId: String(args.notaId),
    };
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timerId = setTimeout(() => reject(new Error('PATCH parse log timeout')), timeoutMs);
    });
    await Promise.race([args.linkFn(args.logId, payload), timeoutPromise]);
    return { linked: true };
  } catch (err) {
    console.warn('Gagal menautkan log baca pesanan ke nota:', err);
    return { linked: false, warning: PATCH_LINK_WARNING_MESSAGE };
  } finally {
    if (timerId !== undefined) clearTimeout(timerId);
  }
}
