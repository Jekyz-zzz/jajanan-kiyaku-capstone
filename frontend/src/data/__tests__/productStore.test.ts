import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mapApiProduct } from '../../services/api.ts';
import { findProductByName, normalizeProductItem, productStore } from '../productStore.ts';
import type { ProductItem } from '../productHppData.ts';

function makeProduct(overrides: Partial<ProductItem> & { id: string; name: string }): ProductItem {
  return normalizeProductItem({
    category: 'Makanan',
    status: 'Tersedia',
    isActive: true,
    productKind: 'fixed',
    salesUnit: 'porsi',
    sellingPriceOffline: 15000,
    sellingPriceOnline: 18000,
    hpp: 8000,
    grossMargin: 46.7,
    portionVolume: 0,
    imageUrl: '',
    ingredientsCost: 8000,
    packagingCost: 0,
    operationalCost: 0,
    recipe: [],
    ...overrides,
  });
}

describe('Phase 5.29.3.1: Frontend Product itemType & variant integration', () => {
  it('mapApiProduct preserves itemType and variant and defaults legacy records to MENU/null', () => {
    const topping = mapApiProduct({
      id: '101',
      categoryId: '2',
      categoryName: 'Seblak',
      sku: 'TOP-CEKER',
      name: 'Ceker',
      unit: 'pcs',
      hppMethod: 'FIXED',
      itemType: 'TOPPING',
      variant: 'Pedas',
      isActive: true,
    });
    assert.equal(topping.itemType, 'TOPPING');
    assert.equal(topping.variant, 'Pedas');

    const legacy = mapApiProduct({
      id: '102',
      sku: 'LEGACY-01',
      name: 'Dimsum Lama',
      unit: 'porsi',
      hppMethod: 'FIXED',
      isActive: true,
    });
    assert.equal(legacy.itemType, 'MENU');
    assert.equal(legacy.variant, null);
  });

  it('normalizeProductItem normalizes legacy product data to MENU/null and preserves variant', () => {
    const legacy = makeProduct({ id: '1', name: 'Seblak' });
    assert.equal(legacy.itemType, 'MENU');
    assert.equal(legacy.variant, null);

    const tambahan = makeProduct({
      id: '2',
      name: 'Es Teh',
      itemType: 'TAMBAHAN',
      variant: 'Jumbo',
    });
    assert.equal(tambahan.itemType, 'TAMBAHAN');
    assert.equal(tambahan.variant, 'Jumbo');
  });

  it('productStore addProduct & updateProduct preserve itemType and variant', () => {
    const added = productStore.addProduct({
      name: 'Dimsum Test',
      category: 'Makanan',
      status: 'Tersedia',
      isActive: true,
      productKind: 'fixed',
      itemType: 'MENU',
      variant: 'Mentai',
      salesUnit: 'porsi',
      sellingPriceOffline: 20000,
      sellingPriceOnline: 24000,
      hpp: 10000,
      grossMargin: 50,
      portionVolume: 0,
      imageUrl: '',
      ingredientsCost: 10000,
      packagingCost: 0,
      operationalCost: 0,
      recipe: [],
    });
    assert.equal(added.itemType, 'MENU');
    assert.equal(added.variant, 'Mentai');

    const updated = productStore.updateProduct(added.id, { itemType: 'TAMBAHAN' });
    assert.equal(updated, true);
    const stored = productStore.getProductById(added.id);
    assert.equal(stored?.itemType, 'TAMBAHAN');
    assert.equal(stored?.variant, 'Mentai');
  });

  it('findProductByName disambiguates variants and avoids arbitrary match when ambiguous', () => {
    const catalog: ProductItem[] = [
      makeProduct({ id: '10', name: 'Dimsum', variant: 'Original' }),
      makeProduct({ id: '11', name: 'Dimsum', variant: 'Mentai' }),
      makeProduct({ id: '12', name: 'Seblak', variant: null }),
    ];

    // Variant specified -> exact match
    assert.equal(findProductByName(catalog, 'Dimsum', 'Mentai')?.id, '11');
    assert.equal(findProductByName(catalog, 'dimsum', 'original')?.id, '10');
    assert.equal(findProductByName(catalog, 'Dimsum', 'Keju'), undefined);

    // Multiple variants, no variant specified -> undefined (not arbitrary)
    assert.equal(findProductByName(catalog, 'Dimsum'), undefined);

    // Single product without variant -> matches
    assert.equal(findProductByName(catalog, 'Seblak')?.id, '12');
    assert.equal(findProductByName(catalog, 'Seblak', null)?.id, '12');
  });
});
