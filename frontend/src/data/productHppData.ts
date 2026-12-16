export type IngredientCategory =
  | 'Bahan Baku'
  | 'Protein'
  | 'Tepung & Kering'
  | 'Bumbu & Saus'
  | 'Dairy & Keju'
  | 'Minuman'
  | 'Kemasan'
  | string;

export interface IngredientItem {
  id: string;
  code?: string;
  name: string;
  category: IngredientCategory;
  /** Calculation base unit (aligned with PostgreSQL `ingredients.unit`). */
  unit: string;
  /** Cost per 1 base unit in IDR (aligned with `ingredients.latest_unit_cost`). */
  unitPrice: number;
  baseUnit?: string;
  purchasePrice?: number;
  purchaseQuantity?: number;
  purchaseUnit?: string;
  isActive?: boolean;
  stockQuantity: number;
  minStock: number;
  supplier: string;
  lastUpdated: string;
}

export interface RecipeIngredient {
  ingredientId: string;
  name: string;
  quantity: number;
  unit: string;
  costPerUnit: number;
  subtotal: number;
  /** Base unit of the referenced master ingredient. */
  baseUnit?: string;
  /** Usage quantity normalized into `baseUnit` for PostgreSQL `fn_get_product_base_hpp`. */
  normalizedQuantity?: number;
  /** Explicit unit-compatibility validation error when units are incompatible. */
  unitMismatchError?: string;
}

export type ProductCategory = 'Makanan' | 'Minuman' | string;

export const DEFAULT_PRODUCT_CATEGORIES: string[] = [
  'Makanan',
  'Minuman',
];

export type ProductKind = 'fixed' | 'topping';
export type ProductItemType = 'MENU' | 'TOPPING' | 'TAMBAHAN';

export interface ProductTopping {
  id: string;
  name: string;
  unit: string; // e.g. 'pcs', 'porsi', 'butir'
  hpp: number; // calculated cost to produce based on ingredient and dosage
  sellingPrice: number; // price charged to customer
  isActive: boolean;
  ingredientId?: string; // ID master bahan baku
  ingredientName?: string; // Nama bahan baku yang digunakan
  quantity?: number; // Takaran pemakaian
  ingredientUnit?: string; // Satuan bahan baku
}

export interface ProductItem {
  id: string;
  name: string;
  category: ProductCategory | string;
  status: 'Tersedia' | 'Stok Kritis' | 'Pre-Order';
  /** Active visibility in POS cashier; inactive products remain intact for historical reports. */
  isActive?: boolean;
  productKind: ProductKind;
  itemType?: ProductItemType;
  variant?: string | null;
  salesUnit: string; // 'porsi', 'cup', dll.
  sellingPriceOffline: number; // POS Dine-in / Offline
  sellingPriceOnline: number; // GoFood/GrabFood
  hpp: number; // calculated HPP
  grossMargin: number; // percentage
  portionVolume: number; // daily average portions
  imageUrl: string;
  ingredientsCost: number; // per-unit recipe cost (backward-compatible)
  packagingCost: number; // per-unit packaging cost (backward-compatible)
  operationalCost: number; // per-unit operational cost (backward-compatible)
  /** Batch production yield (defaults to 1 for legacy products). */
  yieldQuantity?: number;
  /** Yield unit label, e.g. 'pcs', 'porsi', 'cup'. */
  yieldUnit?: string;
  /** Total ingredient cost for 1 production batch. */
  batchIngredientsCost?: number;
  /** Total packaging cost for 1 production batch. */
  batchPackagingCost?: number;
  /** Total operational cost for 1 production batch. */
  batchOperationalCost?: number;
  /** Total production cost for 1 batch before dividing by `yieldQuantity`. */
  totalBatchCost?: number;
  recipe: RecipeIngredient[];
  toppings?: ProductTopping[];
}

export const MASTER_INGREDIENTS: IngredientItem[] = [
  { id: 'ing-1', name: 'Udang Kupas Fresh', category: 'Bahan Baku', unit: 'kg', unitPrice: 85000, stockQuantity: 10, minStock: 5, supplier: 'Supplier Segar', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-2', name: 'Keju Quick Melt / Mozzarella', category: 'Bahan Baku', unit: 'kg', unitPrice: 85000, stockQuantity: 10, minStock: 5, supplier: 'Supplier Keju', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-3', name: 'Daging Ayam Fillet Giling', category: 'Bahan Baku', unit: 'kg', unitPrice: 48000, stockQuantity: 15, minStock: 8, supplier: 'RPA Unggas Segar', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-4', name: 'Kulit Dimsum Tipis', category: 'Bahan Baku', unit: 'lembar', unitPrice: 350, stockQuantity: 500, minStock: 200, supplier: 'Sentra Kulit Dimsum', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-5', name: 'Tepung Takoyaki & Adonan Dashi', category: 'Bahan Baku', unit: 'kg', unitPrice: 25000, stockQuantity: 20, minStock: 10, supplier: 'Distributor Sembako', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-6', name: 'Gurita / Isian Takoyaki', category: 'Bahan Baku', unit: 'kg', unitPrice: 95000, stockQuantity: 8, minStock: 4, supplier: 'Supplier Segar', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-7', name: 'Bumbu Kencur & Rempah Seblak', category: 'Bahan Baku', unit: 'kg', unitPrice: 35000, stockQuantity: 15, minStock: 5, supplier: 'Dapur Rempah', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-8', name: 'Kerupuk Bawang Seblak Mentah', category: 'Bahan Baku', unit: 'kg', unitPrice: 22000, stockQuantity: 25, minStock: 10, supplier: 'Sentra Kerupuk', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-9', name: 'Makaroni Mentah', category: 'Bahan Baku', unit: 'kg', unitPrice: 20000, stockQuantity: 20, minStock: 10, supplier: 'Distributor Sembako', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-10', name: 'Mie Kuning Seblak', category: 'Bahan Baku', unit: 'kg', unitPrice: 16000, stockQuantity: 20, minStock: 10, supplier: 'Distributor Sembako', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-11', name: 'Sosis Sapi & Ayam', category: 'Bahan Baku', unit: 'pcs', unitPrice: 1500, stockQuantity: 150, minStock: 50, supplier: 'Distributor Frozen', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-12', name: 'Bakso Sapi Kuah', category: 'Bahan Baku', unit: 'pcs', unitPrice: 1200, stockQuantity: 200, minStock: 60, supplier: 'Distributor Frozen', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-13', name: 'Dumpling Keju & Ayam', category: 'Bahan Baku', unit: 'pcs', unitPrice: 2000, stockQuantity: 100, minStock: 40, supplier: 'Distributor Frozen', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-14', name: 'Chikuwa & Crab Stick', category: 'Bahan Baku', unit: 'pcs', unitPrice: 1500, stockQuantity: 120, minStock: 40, supplier: 'Distributor Frozen', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-15', name: 'Telur Ayam Segar', category: 'Bahan Baku', unit: 'butir', unitPrice: 2000, stockQuantity: 150, minStock: 50, supplier: 'Peternakan Lokal', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-16', name: 'Ceker & Tulang Ayam Berbumbu', category: 'Bahan Baku', unit: 'kg', unitPrice: 28000, stockQuantity: 15, minStock: 5, supplier: 'RPA Unggas Segar', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-17', name: 'Bubuk Minuman Matcha Premium', category: 'Bahan Baku', unit: 'kg', unitPrice: 95000, stockQuantity: 10, minStock: 4, supplier: 'Supplier Minuman', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-18', name: 'Bubuk Minuman Cokelat Premium', category: 'Bahan Baku', unit: 'kg', unitPrice: 85000, stockQuantity: 10, minStock: 4, supplier: 'Supplier Minuman', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-19', name: 'Cup Minuman 16oz + Tutup Seal', category: 'Bahan Baku', unit: 'pcs', unitPrice: 650, stockQuantity: 500, minStock: 200, supplier: 'Percetakan Kemasan', lastUpdated: new Date().toISOString().slice(0, 10) },
  { id: 'ing-20', name: 'Mika & Wadah Makanan Food-Grade', category: 'Bahan Baku', unit: 'pcs', unitPrice: 750, stockQuantity: 600, minStock: 200, supplier: 'Percetakan Kemasan', lastUpdated: new Date().toISOString().slice(0, 10) },
];

export const INITIAL_PRODUCTS: ProductItem[] = [
  // ==========================================
  // KATEGORI: MAKANAN
  // ==========================================
  {
    id: 'prod-1',
    name: 'Udang Keju',
    category: 'Makanan',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'porsi',
    sellingPriceOffline: 0,
    sellingPriceOnline: 0,
    hpp: 0,
    grossMargin: 0,
    portionVolume: 0,
    imageUrl: 'https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 0,
    packagingCost: 0,
    operationalCost: 0,
    recipe: [],
    toppings: [],
  },
  {
    id: 'prod-2',
    name: 'Dimsum Goreng Keju Lumer',
    category: 'Makanan',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'porsi',
    sellingPriceOffline: 0,
    sellingPriceOnline: 0,
    hpp: 0,
    grossMargin: 0,
    portionVolume: 0,
    imageUrl: 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 0,
    packagingCost: 0,
    operationalCost: 0,
    recipe: [],
    toppings: [],
  },
  {
    id: 'prod-3',
    name: 'Takoyaki',
    category: 'Makanan',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'porsi',
    sellingPriceOffline: 0,
    sellingPriceOnline: 0,
    hpp: 0,
    grossMargin: 0,
    portionVolume: 0,
    imageUrl: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 0,
    packagingCost: 0,
    operationalCost: 0,
    recipe: [],
    toppings: [],
  },
  {
    id: 'prod-4',
    name: 'Seblak Prasmanan',
    category: 'Makanan',
    status: 'Tersedia',
    productKind: 'topping',
    salesUnit: 'porsi',
    sellingPriceOffline: 0,
    sellingPriceOnline: 0,
    hpp: 0,
    grossMargin: 0,
    portionVolume: 0,
    imageUrl: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 0,
    packagingCost: 0,
    operationalCost: 0,
    recipe: [],
    toppings: [
      { id: 'top-1', name: 'Kerupuk', unit: 'porsi', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-2', name: 'Makaroni', unit: 'porsi', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-3', name: 'Mie', unit: 'porsi', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-4', name: 'Sosis', unit: 'pcs', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-5', name: 'Bakso', unit: 'pcs', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-6', name: 'Dumpling', unit: 'pcs', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-7', name: 'Chikuwa', unit: 'pcs', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-8', name: 'Crab Stick', unit: 'pcs', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-9', name: 'Fish Cake', unit: 'pcs', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-10', name: 'Odeng', unit: 'pcs', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-11', name: 'Telur', unit: 'butir', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-12', name: 'Ceker', unit: 'porsi', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-13', name: 'Tulang', unit: 'porsi', hpp: 0, sellingPrice: 0, isActive: true },
      { id: 'top-14', name: 'Sayuran', unit: 'porsi', hpp: 0, sellingPrice: 0, isActive: true },
    ],
  },

  // ==========================================
  // KATEGORI: MINUMAN
  // ==========================================
  {
    id: 'prod-5',
    name: 'Matcha',
    category: 'Minuman',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'cup',
    sellingPriceOffline: 0,
    sellingPriceOnline: 0,
    hpp: 0,
    grossMargin: 0,
    portionVolume: 0,
    imageUrl: 'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 0,
    packagingCost: 0,
    operationalCost: 0,
    recipe: [],
    toppings: [],
  },
  {
    id: 'prod-6',
    name: 'Cokelat',
    category: 'Minuman',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'cup',
    sellingPriceOffline: 0,
    sellingPriceOnline: 0,
    hpp: 0,
    grossMargin: 0,
    portionVolume: 0,
    imageUrl: 'https://images.unsplash.com/photo-1542990253-0d0f5be5f0ed?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 0,
    packagingCost: 0,
    operationalCost: 0,
    recipe: [],
    toppings: [],
  },
  {
    id: 'prod-7',
    name: 'Minuman Lainnya',
    category: 'Minuman',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'cup',
    sellingPriceOffline: 0,
    sellingPriceOnline: 0,
    hpp: 0,
    grossMargin: 0,
    portionVolume: 0,
    imageUrl: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 0,
    packagingCost: 0,
    operationalCost: 0,
    recipe: [],
    toppings: [],
  },
];
