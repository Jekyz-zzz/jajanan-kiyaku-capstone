import test from 'node:test';
import assert from 'node:assert/strict';
import {
  drafToCartItems,
  resolveModalOutletContext,
  validateOrderCartForSubmit,
} from '../orderDraft.ts';
import type { ProductItem } from '../../data/productHppData.ts';
import type { DrafPesanan } from '../../services/api.ts';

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

const TOPPING_CEKER = makeProduct({ id: '48', name: 'Ceker', category: 'Seblak', productKind: 'fixed', itemType: 'TOPPING', sellingPriceOffline: 2000, sellingPriceOnline: 2000, hpp: 1000, salesUnit: 'buah' });
const TOPPING_KERUPUK = makeProduct({ id: '36', name: 'Kerupuk Oren', category: 'Seblak', productKind: 'fixed', itemType: 'TOPPING', sellingPriceOffline: 1000, sellingPriceOnline: 1000, hpp: 500 });

const MOCK_PRODUCTS: ProductItem[] = [
  makeProduct({
    id: '25',
    name: 'Seblak',
    category: 'Seblak',
    itemType: 'MENU',
    salesUnit: 'mangkuk',
    toppings: [
      { id: '48', name: 'Ceker', unit: 'buah', sellingPrice: 2000, hpp: 1000, isActive: true },
      { id: '36', name: 'Kerupuk Oren', unit: 'porsi', sellingPrice: 1000, hpp: 500, isActive: true },
    ],
  }),
  TOPPING_CEKER,
  TOPPING_KERUPUK,
  makeProduct({ id: '69', name: 'Matcha', category: 'Minuman', itemType: 'MENU', sellingPriceOffline: 10000, sellingPriceOnline: 10000, hpp: 4000, salesUnit: 'cup' }),
  makeProduct({ id: '82', name: 'Udang Keju', variant: '12rb', category: 'Camilan', itemType: 'MENU', sellingPriceOffline: 12000, sellingPriceOnline: 12000, hpp: 6000 }),
  makeProduct({ id: '83', name: 'Udang Keju', variant: '15rb', category: 'Camilan', itemType: 'MENU', sellingPriceOffline: 15000, sellingPriceOnline: 15000, hpp: 7500 }),
];

test('Phase OR-S.2: ambiguous Order Reader item (perlu_dicek=true) does not finalize default price and blocks submit', () => {
  const draf: DrafPesanan = {
    items: [
      {
        menu_id: '82',
        nama: 'Udang Keju',
        teks_asli: 'Udang keju 1',
        jumlah: 1,
        varian: null,
        catatan: null,
        topping: [],
        perlu_dicek: true,
        alasan_dicek: 'bisa beberapa item: Udang Keju (12rb), Udang Keju (15rb)',
        harga: 12000,
        harga_dari_topping: false,
        subtotal: 12000,
        total: 12000,
        harga_belum_lengkap: false,
      },
      {
        menu_id: '69',
        nama: 'Matcha',
        teks_asli: 'Matcha 1',
        jumlah: 1,
        varian: null,
        catatan: null,
        topping: [],
        perlu_dicek: false,
        alasan_dicek: null,
        harga: 10000,
        harga_dari_topping: false,
        subtotal: 10000,
        total: 10000,
        harga_belum_lengkap: false,
      },
    ],
    tidak_dikenali: [],
    catatan_umum: null,
    model_version: 'crf-v3',
    total: 22000,
    harga_belum_lengkap: false,
  };

  const rows = drafToCartItems(draf, MOCK_PRODUCTS, 'Offline Store');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].productId, '');
  assert.equal(rows[0].unitPrice, 0);
  assert.equal(rows[0].subtotalPrice, 0);
  assert.equal(rows[0].aiReview?.unresolved, true);
  assert.match(rows[0].aiReview?.reason || '', /Udang Keju \(12rb\), Udang Keju \(15rb\)/);

  assert.equal(rows[1].productId, '69');
  assert.equal(rows[1].unitPrice, 10000);
  assert.equal(rows[1].aiReview, undefined);

  const beforePick = validateOrderCartForSubmit(rows, MOCK_PRODUCTS, 'Offline Store');
  assert.equal(beforePick.isValid, false);

  rows[0] = {
    ...rows[0],
    productId: '83',
    unitPrice: 15000,
    subtotalPrice: 15000,
    aiReview: undefined,
  };
  const afterPick = validateOrderCartForSubmit(rows, MOCK_PRODUCTS, 'Offline Store');
  assert.equal(afterPick.isValid, true);
});

test('Phase OR-S.2: Seblak Rp0 with valid toppings passes validation, invalid Rp0 item is blocked', () => {
  const seblakDraft: DrafPesanan = {
    items: [
      {
        menu_id: '25',
        nama: 'Seblak',
        teks_asli: 'seblak',
        jumlah: 1,
        varian: null,
        catatan: 'pedes lv 2',
        topping: [
          {
            menu_id: '48',
            nama: 'Ceker',
            jumlah: 2,
            perlu_dicek: false,
            alasan_dicek: null,
            harga: 2000,
            subtotal: 4000,
          },
        ],
        perlu_dicek: false,
        alasan_dicek: null,
        harga: 4000,
        harga_dari_topping: true,
        subtotal: 4000,
        total: 4000,
        harga_belum_lengkap: false,
      },
    ],
    tidak_dikenali: [],
    catatan_umum: null,
    model_version: 'crf-v3',
    total: 4000,
    harga_belum_lengkap: false,
  };
  const seblakRows = drafToCartItems(seblakDraft, MOCK_PRODUCTS, 'Offline Store');
  const validSeblak = validateOrderCartForSubmit(seblakRows, MOCK_PRODUCTS, 'Offline Store');
  assert.equal(validSeblak.isValid, true, validSeblak.error);

  const invalidZeroMenu = validateOrderCartForSubmit(
    [
      {
        productId: '69',
        productName: 'Matcha',
        category: 'Minuman',
        productKind: 'fixed',
        salesUnit: 'cup',
        quantity: 1,
        unitPrice: 0,
        unitHpp: 0,
        subtotalPrice: 0,
        subtotalHpp: 0,
      },
    ],
    MOCK_PRODUCTS,
    'Offline Store'
  );
  assert.equal(invalidZeroMenu.isValid, false);
});

test('Phase OR-S.2: resolveModalOutletContext enforces RBAC and safe inheritance', () => {
  const outlets = [
    { id: '1', name: 'Warung Jajanan Kiyaku' },
    { id: '2', name: 'CFD Jl. Ibrahim Adjie' },
  ];

  assert.equal(
    resolveModalOutletContext({
      activeOutletId: 'all',
      activeOutletName: 'Semua Outlet',
      activeOutlets: outlets,
      isAdminPusat: true,
    }),
    ''
  );

  assert.equal(
    resolveModalOutletContext({
      activeOutletId: '1',
      activeOutletName: 'Warung Jajanan Kiyaku',
      activeOutlets: outlets,
      isAdminPusat: true,
    }),
    'Warung Jajanan Kiyaku'
  );

  assert.equal(
    resolveModalOutletContext({
      activeOutletId: 'all',
      activeOutletName: 'Semua Outlet',
      activeOutlets: outlets,
      userOutlets: [{ id: '2', name: 'CFD Jl. Ibrahim Adjie' }],
      isAdminPusat: false,
    }),
    'CFD Jl. Ibrahim Adjie'
  );

  assert.equal(
    resolveModalOutletContext({
      activeOutletId: '1',
      activeOutletName: 'Warung Jajanan Kiyaku',
      activeOutlets: outlets,
      userOutlets: [{ id: '2', name: 'CFD Jl. Ibrahim Adjie' }],
      isAdminPusat: false,
    }),
    'CFD Jl. Ibrahim Adjie'
  );
});
