import type { ProductItem } from '../data/productHppData';
import type { ChannelCategory, TransactionItem } from '../data/transactionStore';
import type { DrafPesanan } from '../services/api';
import {
  isProductSellableInPos,
  isToppingBasedZeroPriceMenu,
  resolvePosUnitPrice,
  validateSeblakCartState,
} from './priceCalculator';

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

  if (!product || !sellable || args.flagged) {
    const why = !product
      ? args.menuId === null
        ? 'Tidak cocok dengan menu'
        : 'Menu tidak ditemukan di daftar produk'
      : !sellable
      ? 'Produk tidak aktif atau harganya Rp0 di POS'
      : null;
    return {
      productId: '',
      productName: args.fallbackName,
      category: product?.category || '',
      productKind: 'fixed',
      salesUnit: product?.salesUnit || 'porsi',
      quantity: args.quantity,
      unitPrice: 0,
      unitHpp: 0,
      subtotalPrice: 0,
      subtotalHpp: 0,
      itemNotes: args.notes || undefined,
      aiReview: { reason: joinReasons(why, args.reason) || 'Perlu dicek kasir', unresolved: true },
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

export interface OrderCartValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validate cart items before any transaction save (draft, selesai, or print).
 * Blocks unresolved Order Reader items (missing productId or perlu_dicek/unresolved),
 * invalid Rp0 items (other than valid topping-based Seblak), and Seblak without toppings.
 */
export function validateOrderCartForSubmit(
  cartItems: TransactionItem[],
  products: ProductItem[],
  channelCategory: ChannelCategory
): OrderCartValidationResult {
  if (cartItems.length === 0) {
    return { isValid: false, error: 'Pilih minimal 1 menu sebelum menyimpan.' };
  }

  for (const item of cartItems) {
    if (!item.productId || item.aiReview?.unresolved) {
      return {
        isValid: false,
        error:
          'Ada item dari chat WA yang belum dipilih atau masih perlu dikonfirmasi (bertanda ⚠). Pilih varian/menu yang sesuai atau hapus item tersebut.',
      };
    }

    const product = products.find((p) => String(p.id) === String(item.productId));
    const isSeblakParent = product
      ? isToppingBasedZeroPriceMenu(product, products, channelCategory) ||
        (product.itemType === 'MENU' && resolvePosUnitPrice(product, channelCategory) <= 0)
      : false;
    if (!isSeblakParent && (!Number.isFinite(item.unitPrice) || item.unitPrice <= 0)) {
      return {
        isValid: false,
        error: `Item "${item.productName}" memiliki harga Rp 0 yang tidak valid. Pilih varian/menu dengan harga valid.`,
      };
    }
  }

  const seblakCheck = validateSeblakCartState(cartItems, products, channelCategory);
  if (!seblakCheck.isValid) {
    return {
      isValid: false,
      error: seblakCheck.error || 'Seblak Rp0 wajib memiliki minimal 1 topping valid.',
    };
  }

  return { isValid: true };
}

export interface ModalOutletContextInput {
  initialDraftOutlet?: string | null;
  activeOutletId: string;
  activeOutletName: string;
  activeOutlets: Array<{ id: string; name: string }>;
  userOutlets?: Array<{ id: string; name: string }>;
  isAdminPusat: boolean;
}

/**
 * Resolve the initial physical outlet for NewTransactionModal safely within RBAC.
 * Returns '' when global 'all' is selected and user has access to multiple outlets.
 */
export function resolveModalOutletContext(input: ModalOutletContextInput): string {
  const allowedOutlets = input.isAdminPusat
    ? input.activeOutlets
    : input.activeOutlets.filter((o) =>
        (input.userOutlets ?? []).some(
          (uo) => String(uo.id) === String(o.id) || uo.name.toLowerCase() === o.name.toLowerCase()
        )
      );

  if (input.initialDraftOutlet) {
    const draftAllowed = allowedOutlets.find(
      (o) =>
        o.name.toLowerCase() === input.initialDraftOutlet!.toLowerCase() ||
        String(o.id) === String(input.initialDraftOutlet)
    );
    if (draftAllowed) return draftAllowed.name;
    return input.isAdminPusat ? input.initialDraftOutlet : '';
  }

  if (input.activeOutletId && input.activeOutletId !== 'all') {
    const matchedActive = allowedOutlets.find(
      (o) =>
        String(o.id) === String(input.activeOutletId) ||
        o.name.toLowerCase() === input.activeOutletName.toLowerCase()
    );
    if (matchedActive) return matchedActive.name;
  }

  if (allowedOutlets.length === 1) {
    return allowedOutlets[0].name;
  }

  return '';
}
