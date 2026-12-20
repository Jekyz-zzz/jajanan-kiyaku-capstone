import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ProductItem } from '../../data/productHppData.ts';
import {
  buildSeblakWithToppingsCartRows,
  formatProductDisplayName,
  getValidToppingsForMenu,
  isProductSellableInPos,
  isToppingBasedZeroPriceMenu,
  matchesProductSearch,
  validateSeblakCartState,
} from '../priceCalculator.ts';
import { drafToCartItems } from '../orderDraft.ts';

function makeProduct(overrides: Partial<ProductItem> & { id: string; name: string }): ProductItem {
  return {
    category: 'Seblak',
    status: 'Tersedia',
    isActive: true,
    productKind: 'fixed',
    itemType: 'MENU',
    variant: null,
    salesUnit: 'porsi',
    sellingPriceOffline: 0,
    sellingPriceOnline: 0,
    hpp: 0,
    grossMargin: 0,
    portionVolume: 0,
    imageUrl: '',
    ingredientsCost: 0,
    packagingCost: 0,
    operationalCost: 0,
    recipe: [],
    ...overrides,
  };
}

const SEBLAK = makeProduct({
  id: '25',
  name: 'Seblak',
  category: 'Seblak',
  itemType: 'MENU',
  salesUnit: 'mangkuk',
  sellingPriceOffline: 0,
});

const EXTRA_CABE = makeProduct({
  id: '26',
  name: 'Extra Cabe',
  category: 'Seblak',
  itemType: 'TAMBAHAN',
  sellingPriceOffline: 0,
});

const TOPPING_CEKER = makeProduct({
  id: '48',
  name: 'Ceker',
  category: 'Seblak',
  itemType: 'TOPPING',
  salesUnit: 'buah',
  sellingPriceOffline: 2000,
});

const TOPPING_TELUR = makeProduct({
  id: '34',
  name: 'Telur Ayam',
  category: 'Seblak',
  itemType: 'TOPPING',
  salesUnit: 'butir',
  sellingPriceOffline: 3000,
});

const TOPPING_UNPRICED = makeProduct({
  id: '999',
  name: 'Topping Gratis',
  category: 'Seblak',
  itemType: 'TOPPING',
  sellingPriceOffline: 0,
});

const TAMBAHAN_KIKIL = makeProduct({
  id: '68',
  name: 'Add Kikil Sapi',
  category: 'Seblak',
  itemType: 'TAMBAHAN',
  sellingPriceOffline: 3000,
});

const UDANG_12 = makeProduct({
  id: '82',
  name: 'Udang Keju',
  category: 'Jajanan Hits',
  itemType: 'MENU',
  variant: '12rb',
  sellingPriceOffline: 12000,
});

const UDANG_15 = makeProduct({
  id: '83',
  name: 'Udang Keju',
  category: 'Jajanan Hits',
  itemType: 'MENU',
  variant: '15rb',
  sellingPriceOffline: 15000,
});

const ALL_PRODUCTS: ProductItem[] = [
  SEBLAK,
  EXTRA_CABE,
  TOPPING_CEKER,
  TOPPING_TELUR,
  TOPPING_UNPRICED,
  TAMBAHAN_KIKIL,
  UDANG_12,
  UDANG_15,
];

describe('Phase 5.29.5.1: Variant display, search, and disambiguation', () => {
  it('formats product name with variant and omits label when variant is null or legacy undefined', () => {
    assert.equal(formatProductDisplayName(UDANG_12), 'Udang Keju — 12rb');
    assert.equal(formatProductDisplayName(UDANG_15), 'Udang Keju — 15rb');
    assert.equal(formatProductDisplayName(SEBLAK), 'Seblak');
    assert.equal(formatProductDisplayName({ name: 'Produk Lama' }), 'Produk Lama');
  });

  it('searches by product name and variant without swapping products', () => {
    assert.equal(matchesProductSearch(UDANG_12, 'udang'), true);
    assert.equal(matchesProductSearch(UDANG_12, '12rb'), true);
    assert.equal(matchesProductSearch(UDANG_12, '15rb'), false);
    assert.equal(matchesProductSearch(UDANG_15, '15rb'), true);

    const matchedById = ALL_PRODUCTS.find((p) => p.id === '83');
    assert.equal(matchedById?.variant, '15rb');
    assert.equal(matchedById?.sellingPriceOffline, 15000);
  });
});

describe('Phase 5.29.5.1: Seblak Rp0 + Topping POS rules', () => {
  it('allows Seblak Rp0 in POS when valid toppings exist, while blocking A01 Extra Cabe', () => {
    assert.equal(isToppingBasedZeroPriceMenu(SEBLAK, ALL_PRODUCTS, 'Offline Store'), true);
    assert.equal(isProductSellableInPos(SEBLAK, 'Offline Store', ALL_PRODUCTS), true);
    assert.equal(isProductSellableInPos(EXTRA_CABE, 'Offline Store', ALL_PRODUCTS), false);
  });

  it('rejects Seblak without topping', () => {
    const res = buildSeblakWithToppingsCartRows({
      parentProduct: SEBLAK,
      parentQuantity: 1,
      toppingSelections: [],
      allProducts: ALL_PRODUCTS,
      channelCategory: 'Offline Store',
    });
    assert.equal(res.ok, false);
  });

  it('accepts Seblak + 1 valid topping and + multiple toppings with exact totals', () => {
    const one = buildSeblakWithToppingsCartRows({
      parentProduct: SEBLAK,
      parentQuantity: 1,
      toppingSelections: [{ toppingId: TOPPING_CEKER.id, quantity: 1 }],
      allProducts: ALL_PRODUCTS,
      channelCategory: 'Offline Store',
    });
    assert.equal(one.ok, true);
    if (one.ok) {
      assert.equal(one.totalPrice, 2000);
      assert.equal(one.rows[0].unitPrice, 0);
      assert.equal(one.rows[1].subtotalPrice, 2000);
    }

    const multi = buildSeblakWithToppingsCartRows({
      parentProduct: SEBLAK,
      parentQuantity: 1,
      toppingSelections: [
        { toppingId: TOPPING_CEKER.id, quantity: 2 },
        { toppingId: TOPPING_TELUR.id, quantity: 1 },
      ],
      allProducts: ALL_PRODUCTS,
      channelCategory: 'Offline Store',
    });
    assert.equal(multi.ok, true);
    if (multi.ok) {
      assert.equal(multi.totalPrice, 7000);
    }
  });

  it('scales topping quantity by parent quantity=2 without double counting', () => {
    const res = buildSeblakWithToppingsCartRows({
      parentProduct: SEBLAK,
      parentQuantity: 2,
      toppingSelections: [{ toppingId: TOPPING_CEKER.id, quantity: 2 }],
      allProducts: ALL_PRODUCTS,
      channelCategory: 'Offline Store',
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.rows[0].quantity, 2);
      assert.equal(res.rows[0].subtotalPrice, 0);
      assert.equal(res.rows[1].quantity, 4);
      assert.equal(res.rows[1].unitPrice, 2000);
      assert.equal(res.rows[1].subtotalPrice, 8000);
      assert.equal(res.totalPrice, 8000);
    }
  });

  it('blocks checkout if toppings are removed from cart leaving Seblak Rp0 alone', () => {
    const res = buildSeblakWithToppingsCartRows({
      parentProduct: SEBLAK,
      parentQuantity: 1,
      toppingSelections: [{ toppingId: TOPPING_CEKER.id, quantity: 1 }],
      allProducts: ALL_PRODUCTS,
      channelCategory: 'Offline Store',
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(validateSeblakCartState(res.rows, ALL_PRODUCTS, 'Offline Store').isValid, true);
      const onlySeblak = [res.rows[0]];
      assert.equal(validateSeblakCartState(onlySeblak, ALL_PRODUCTS, 'Offline Store').isValid, false);
    }
  });

  it('rejects unpriced topping, A01 Extra Cabe, and normal TAMBAHAN as Seblak topping', () => {
    const validIds = getValidToppingsForMenu(SEBLAK, ALL_PRODUCTS, 'Offline Store').map((t) => t.id);
    assert.deepEqual(validIds, ['48', '34']);
    assert.equal(validIds.includes(TOPPING_UNPRICED.id), false);
    assert.equal(validIds.includes(EXTRA_CABE.id), false);
    assert.equal(validIds.includes(TAMBAHAN_KIKIL.id), false);

    for (const badId of [TOPPING_UNPRICED.id, EXTRA_CABE.id, TAMBAHAN_KIKIL.id]) {
      const res = buildSeblakWithToppingsCartRows({
        parentProduct: SEBLAK,
        parentQuantity: 1,
        toppingSelections: [{ toppingId: badId, quantity: 1 }],
        allProducts: ALL_PRODUCTS,
        channelCategory: 'Offline Store',
      });
      assert.equal(res.ok, false);
    }
  });

  it('keeps WhatsApp orderDraft Seblak Rp0 + Topping flow working without regression', () => {
    const rows = drafToCartItems(
      {
        items: [
          {
            teks_asli: '2x seblak + 2 ceker',
            menu_id: '25',
            nama: 'Seblak',
            varian: null,
            jumlah: 2,
            topping: [
              { menu_id: '48', nama: 'Ceker', jumlah: 2, harga: 2000, subtotal: 4000 },
            ],
            catatan: null,
            perlu_dicek: false,
            alasan_dicek: null,
            harga: 4000,
            harga_dari_topping: true,
            subtotal: 8000,
            total: 8000,
            harga_belum_lengkap: false,
          },
        ],
        tidak_dikenali: [],
        catatan_umum: null,
        model_version: 'test',
        total: 8000,
        harga_belum_lengkap: false,
      },
      ALL_PRODUCTS,
      'Offline Store'
    );
    assert.equal(rows.length, 2);
    assert.equal(rows[0].unitPrice, 0);
    assert.equal(rows[1].quantity, 4);
    assert.equal(rows[1].subtotalPrice, 8000);
  });
});
