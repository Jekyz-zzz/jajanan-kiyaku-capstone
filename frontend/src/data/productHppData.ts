export interface IngredientItem {
  id: string;
  name: string;
  category: 'Daging & Protein' | 'Bahan Pokok' | 'Saus & Bumbu' | 'Kemasan';
  unit: string;
  unitPrice: number; // in IDR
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
}

export type ProductCategory = 'Makanan' | 'Camilan' | 'Minuman' | 'Dessert' | 'Lainnya';

export const DEFAULT_PRODUCT_CATEGORIES: ProductCategory[] = [
  'Makanan',
  'Camilan',
  'Minuman',
  'Dessert',
  'Lainnya',
];

export type ProductKind = 'fixed' | 'topping';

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
  productKind: ProductKind;
  salesUnit: string; // 'porsi', 'pcs', 'box', 'gelas', dll.
  sellingPriceOffline: number; // POS Dine-in (for fixed: selling price; for topping: base portion price, e.g. 5000 or 0)
  sellingPriceOnline: number; // GoFood/GrabFood
  hpp: number; // calculated HPP (for fixed: total HPP; for topping: base HPP)
  grossMargin: number; // percentage
  portionVolume: number; // daily average portions
  imageUrl: string;
  ingredientsCost: number; // for fixed: total recipe; for topping: base ingredients
  packagingCost: number;
  operationalCost: number; // gas, electricity, direct labor
  recipe: RecipeIngredient[];
  toppings?: ProductTopping[];
}

export const MASTER_INGREDIENTS: IngredientItem[] = [
  { id: 'ing-1', name: 'Daging Smoked Beef Premium', category: 'Daging & Protein', unit: 'kg', unitPrice: 95000, stockQuantity: 24, minStock: 15, supplier: 'CV Aroma Meat Jakarta', lastUpdated: '25 Okt 2026' },
  { id: 'ing-2', name: 'Daging Fillet Paha Ayam', category: 'Daging & Protein', unit: 'kg', unitPrice: 48000, stockQuantity: 35, minStock: 20, supplier: 'RPA Unggas Jaya', lastUpdated: '26 Okt 2026' },
  { id: 'ing-3', name: 'Udang Kupas Bersih Fresh', category: 'Daging & Protein', unit: 'kg', unitPrice: 85000, stockQuantity: 12, minStock: 10, supplier: 'Nelayan Segar Muara Baru', lastUpdated: '27 Okt 2026' },
  { id: 'ing-4', name: 'Telur Ayam Negeri Segar', category: 'Daging & Protein', unit: 'butir', unitPrice: 1850, stockQuantity: 240, minStock: 100, supplier: 'Peternakan Berkah Blitar', lastUpdated: '28 Okt 2026' },
  { id: 'ing-5', name: 'Kulit Risoles / Lumpia Lentur', category: 'Bahan Pokok', unit: 'lembar', unitPrice: 450, stockQuantity: 850, minStock: 400, supplier: 'Sentra Kulit Lumpia Cikini', lastUpdated: '27 Okt 2026' },
  { id: 'ing-6', name: 'Kulit Pangsit / Dimsum Tipis', category: 'Bahan Pokok', unit: 'lembar', unitPrice: 350, stockQuantity: 620, minStock: 300, supplier: 'Sentra Kulit Lumpia Cikini', lastUpdated: '26 Okt 2026' },
  { id: 'ing-7', name: 'Tepung Terigu Segitiga Biru', category: 'Bahan Pokok', unit: 'kg', unitPrice: 13500, stockQuantity: 150, minStock: 50, supplier: 'Distributor Sembako Maju', lastUpdated: '20 Okt 2026' },
  { id: 'ing-8', name: 'Tepung Tapioka Cap Tani', category: 'Bahan Pokok', unit: 'kg', unitPrice: 14000, stockQuantity: 80, minStock: 40, supplier: 'Distributor Sembako Maju', lastUpdated: '20 Okt 2026' },
  { id: 'ing-9', name: 'Minyak Goreng Sawit Curah Higienis', category: 'Bahan Pokok', unit: 'liter', unitPrice: 17500, stockQuantity: 120, minStock: 60, supplier: 'Agen Minyak Sawit Jaya', lastUpdated: '24 Okt 2026' },
  { id: 'ing-10', name: 'Mayones Jepang Spesial', category: 'Saus & Bumbu', unit: 'kg', unitPrice: 42000, stockQuantity: 30, minStock: 15, supplier: 'Kewpie Foodservice ID', lastUpdated: '22 Okt 2026' },
  { id: 'ing-11', name: 'Keju Cheddar Quick Melt', category: 'Saus & Bumbu', unit: 'kg', unitPrice: 78000, stockQuantity: 18, minStock: 10, supplier: 'Kewpie Foodservice ID', lastUpdated: '21 Okt 2026' },
  { id: 'ing-12', name: 'Bumbu Rujak Pedas Manis', category: 'Saus & Bumbu', unit: 'kg', unitPrice: 32000, stockQuantity: 25, minStock: 10, supplier: 'Dapur Rempah Nusantara', lastUpdated: '23 Okt 2026' },
  { id: 'ing-13', name: 'Box Kardus Snack Food-Grade', category: 'Kemasan', unit: 'pcs', unitPrice: 850, stockQuantity: 1200, minStock: 500, supplier: 'Percetakan Kemasan Prima', lastUpdated: '15 Okt 2026' },
  { id: 'ing-14', name: 'Kertas Roti & Stiker Segel Kiyaku', category: 'Kemasan', unit: 'set', unitPrice: 350, stockQuantity: 1800, minStock: 600, supplier: 'Percetakan Kemasan Prima', lastUpdated: '15 Okt 2026' },
  { id: 'ing-15', name: 'Kerupuk Oren Mentah Gurih', category: 'Bahan Pokok', unit: 'kg', unitPrice: 22000, stockQuantity: 45, minStock: 20, supplier: 'Sentra Kerupuk Garut', lastUpdated: '28 Okt 2026' },
  { id: 'ing-16', name: 'Cuanki Lidah Kering Spesial', category: 'Bahan Pokok', unit: 'pcs', unitPrice: 400, stockQuantity: 650, minStock: 250, supplier: 'Sentra Cuanki Garut', lastUpdated: '28 Okt 2026' },
  { id: 'ing-17', name: 'Tulang Ayam Rebus Berbumbu', category: 'Daging & Protein', unit: 'kg', unitPrice: 28000, stockQuantity: 30, minStock: 15, supplier: 'RPA Unggas Jaya', lastUpdated: '27 Okt 2026' },
  { id: 'ing-18', name: 'Mie Kuning Kering Seblak', category: 'Bahan Pokok', unit: 'kg', unitPrice: 16000, stockQuantity: 50, minStock: 20, supplier: 'Distributor Sembako Maju', lastUpdated: '26 Okt 2026' },
  { id: 'ing-19', name: 'Bumbu Kencur & Cabai Kuah Seblak', category: 'Saus & Bumbu', unit: 'kg', unitPrice: 35000, stockQuantity: 25, minStock: 10, supplier: 'Dapur Rempah Nusantara', lastUpdated: '28 Okt 2026' },
  { id: 'ing-20', name: 'Sosis Sapi Panggang Iris', category: 'Daging & Protein', unit: 'pcs', unitPrice: 1500, stockQuantity: 300, minStock: 100, supplier: 'CV Aroma Meat Jakarta', lastUpdated: '27 Okt 2026' },
];

export const INITIAL_PRODUCTS: ProductItem[] = [
  {
    id: 'prod-1',
    name: 'Risoles Smoked Beef Mayo Melt',
    category: 'Camilan',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'pcs',
    sellingPriceOffline: 9500,
    sellingPriceOnline: 12500,
    hpp: 3200,
    grossMargin: 66.3,
    portionVolume: 1480,
    imageUrl: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 2150,
    packagingCost: 650,
    operationalCost: 400,
    recipe: [
      { ingredientId: 'ing-5', name: 'Kulit Risoles Lentur', quantity: 1, unit: 'lembar', costPerUnit: 450, subtotal: 450 },
      { ingredientId: 'ing-1', name: 'Daging Smoked Beef (20g)', quantity: 0.02, unit: 'kg', costPerUnit: 95000, subtotal: 1900 },
      { ingredientId: 'ing-4', name: 'Telur Rebus (1/4 butir)', quantity: 0.25, unit: 'butir', costPerUnit: 1850, subtotal: 462 },
      { ingredientId: 'ing-10', name: 'Mayones Spesial (15g)', quantity: 0.015, unit: 'kg', costPerUnit: 42000, subtotal: 630 },
      { ingredientId: 'ing-9', name: 'Minyak Goreng Penggorengan', quantity: 0.03, unit: 'liter', costPerUnit: 17500, subtotal: 525 },
    ],
    toppings: [],
  },
  {
    id: 'prod-2',
    name: 'Dimsum Ayam Udang Siomay (4 pcs)',
    category: 'Camilan',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'porsi',
    sellingPriceOffline: 16000,
    sellingPriceOnline: 20000,
    hpp: 5800,
    grossMargin: 63.8,
    portionVolume: 1120,
    imageUrl: 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 4550,
    packagingCost: 750,
    operationalCost: 500,
    recipe: [
      { ingredientId: 'ing-2', name: 'Daging Fillet Paha Ayam (60g)', quantity: 0.06, unit: 'kg', costPerUnit: 48000, subtotal: 2880 },
      { ingredientId: 'ing-3', name: 'Udang Kupas Segar (20g)', quantity: 0.02, unit: 'kg', costPerUnit: 85000, subtotal: 1700 },
      { ingredientId: 'ing-6', name: 'Kulit Dimsum Tipis (4 lembar)', quantity: 4, unit: 'lembar', costPerUnit: 350, subtotal: 1400 },
      { ingredientId: 'ing-8', name: 'Tepung Tapioka (10g)', quantity: 0.01, unit: 'kg', costPerUnit: 14000, subtotal: 140 },
    ],
    toppings: [],
  },
  {
    id: 'prod-3',
    name: 'Pastel Ragout Ayam Telur Sayur',
    category: 'Camilan',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'pcs',
    sellingPriceOffline: 8500,
    sellingPriceOnline: 11000,
    hpp: 3300,
    grossMargin: 61.2,
    portionVolume: 940,
    imageUrl: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 2250,
    packagingCost: 650,
    operationalCost: 400,
    recipe: [
      { ingredientId: 'ing-7', name: 'Tepung Terigu Kulit (40g)', quantity: 0.04, unit: 'kg', costPerUnit: 13500, subtotal: 540 },
      { ingredientId: 'ing-2', name: 'Ayam Suwir Isian (25g)', quantity: 0.025, unit: 'kg', costPerUnit: 48000, subtotal: 1200 },
      { ingredientId: 'ing-4', name: 'Telur Rebus (1/4 butir)', quantity: 0.25, unit: 'butir', costPerUnit: 1850, subtotal: 462 },
      { ingredientId: 'ing-9', name: 'Minyak Goreng', quantity: 0.03, unit: 'liter', costPerUnit: 17500, subtotal: 525 },
    ],
    toppings: [],
  },
  {
    id: 'prod-4',
    name: 'Cireng Crispy Bumbu Rujak Pedas',
    category: 'Camilan',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'porsi',
    sellingPriceOffline: 12000,
    sellingPriceOnline: 15500,
    hpp: 4200,
    grossMargin: 65.0,
    portionVolume: 890,
    imageUrl: 'https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 2900,
    packagingCost: 800,
    operationalCost: 500,
    recipe: [
      { ingredientId: 'ing-8', name: 'Tepung Tapioka Premium (120g)', quantity: 0.12, unit: 'kg', costPerUnit: 14000, subtotal: 1680 },
      { ingredientId: 'ing-12', name: 'Bumbu Rujak Pedas Manis (40g)', quantity: 0.04, unit: 'kg', costPerUnit: 32000, subtotal: 1280 },
      { ingredientId: 'ing-9', name: 'Minyak Goreng', quantity: 0.04, unit: 'liter', costPerUnit: 17500, subtotal: 700 },
    ],
    toppings: [],
  },
  {
    id: 'prod-5',
    name: 'Tahu Bakso Sapi Crispy Semarang',
    category: 'Camilan',
    status: 'Stok Kritis',
    productKind: 'fixed',
    salesUnit: 'porsi',
    sellingPriceOffline: 14000,
    sellingPriceOnline: 17500,
    hpp: 5600,
    grossMargin: 60.0,
    portionVolume: 610,
    imageUrl: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 4200,
    packagingCost: 850,
    operationalCost: 550,
    recipe: [
      { ingredientId: 'ing-1', name: 'Adonan Bakso Daging Sapi (50g)', quantity: 0.05, unit: 'kg', costPerUnit: 95000, subtotal: 4750 },
      { ingredientId: 'ing-9', name: 'Minyak Goreng', quantity: 0.035, unit: 'liter', costPerUnit: 17500, subtotal: 612 },
    ],
    toppings: [],
  },
  {
    id: 'prod-6',
    name: 'Pastel Ayam Jumbo Spesial Daging',
    category: 'Camilan',
    status: 'Pre-Order',
    productKind: 'fixed',
    salesUnit: 'pcs',
    sellingPriceOffline: 11000,
    sellingPriceOnline: 13500,
    hpp: 6800,
    grossMargin: 38.2, // Below 50% margin threshold
    portionVolume: 320,
    imageUrl: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 5350,
    packagingCost: 850,
    operationalCost: 600,
    recipe: [
      { ingredientId: 'ing-7', name: 'Tepung Terigu Kulit (60g)', quantity: 0.06, unit: 'kg', costPerUnit: 13500, subtotal: 810 },
      { ingredientId: 'ing-2', name: 'Daging Ayam Paha (50g)', quantity: 0.05, unit: 'kg', costPerUnit: 48000, subtotal: 2400 },
      { ingredientId: 'ing-4', name: 'Telur Rebus (1/2 butir)', quantity: 0.5, unit: 'butir', costPerUnit: 1850, subtotal: 925 },
      { ingredientId: 'ing-11', name: 'Keju Cheddar (15g)', quantity: 0.015, unit: 'kg', costPerUnit: 78000, subtotal: 1170 },
    ],
    toppings: [],
  },
  {
    id: 'prod-7',
    name: 'Seblak Komplit Prasmanan Kiyaku',
    category: 'Makanan',
    status: 'Tersedia',
    productKind: 'topping',
    salesUnit: 'porsi',
    sellingPriceOffline: 0, // Mengikuti topping yang dipilih pelanggan (tanpa harga dasar otomatis)
    sellingPriceOnline: 0,
    hpp: 3800, // HPP Dasar Pesanan = Bumbu (2.000) + Packaging (1.000) + Operasional (800)
    grossMargin: 0,
    portionVolume: 450,
    imageUrl: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 2000, // Total Biaya Bumbu Kuah Dasar
    packagingCost: 1000, // Packaging per pesanan
    operationalCost: 800, // Operasional dapur per pesanan
    recipe: [
      { ingredientId: 'ing-19', name: 'Bumbu Kencur & Cabai Kuah Seblak (40g)', quantity: 0.04, unit: 'kg', costPerUnit: 35000, subtotal: 1400 },
      { ingredientId: 'ing-15', name: 'Kerupuk Oren Mentah Gurih (25g)', quantity: 0.025, unit: 'kg', costPerUnit: 22000, subtotal: 550 },
      { ingredientId: 'ing-9', name: 'Minyak Goreng Tumis Bumbu (3ml)', quantity: 0.003, unit: 'liter', costPerUnit: 17500, subtotal: 50 },
    ],
    toppings: [
      { id: 'top-1', name: 'Cuanki Lidah Kering (2 pcs)', unit: 'porsi', ingredientId: 'ing-16', ingredientName: 'Cuanki Lidah Kering Spesial', quantity: 2, ingredientUnit: 'pcs', hpp: 800, sellingPrice: 2500, isActive: true },
      { id: 'top-2', name: 'Tulang Ayam Gurih (80g)', unit: 'porsi', ingredientId: 'ing-17', ingredientName: 'Tulang Ayam Rebus Berbumbu', quantity: 0.08, ingredientUnit: 'kg', hpp: 2240, sellingPrice: 5000, isActive: true },
      { id: 'top-3', name: 'Telur Ayam Utuh (1 butir)', unit: 'butir', ingredientId: 'ing-4', ingredientName: 'Telur Ayam Negeri Segar', quantity: 1, ingredientUnit: 'butir', hpp: 1850, sellingPrice: 4000, isActive: true },
      { id: 'top-4', name: 'Sosis Sapi Iris (1 batang)', unit: 'pcs', ingredientId: 'ing-20', ingredientName: 'Sosis Sapi Panggang Iris', quantity: 1, ingredientUnit: 'pcs', hpp: 1500, sellingPrice: 3500, isActive: true },
      { id: 'top-5', name: 'Mie Kuning Tambahan (50g)', unit: 'porsi', ingredientId: 'ing-18', ingredientName: 'Mie Kuning Kering Seblak', quantity: 0.05, ingredientUnit: 'kg', hpp: 800, sellingPrice: 2500, isActive: true },
      { id: 'top-6', name: 'Kerupuk Oren Ekstra (50g)', unit: 'porsi', ingredientId: 'ing-15', ingredientName: 'Kerupuk Oren Mentah Gurih', quantity: 0.05, ingredientUnit: 'kg', hpp: 1100, sellingPrice: 2000, isActive: true },
    ],
  },
  {
    id: 'prod-8',
    name: 'Es Kopi Susu Aren Kiyaku',
    category: 'Minuman',
    status: 'Tersedia',
    productKind: 'fixed',
    salesUnit: 'gelas',
    sellingPriceOffline: 15000,
    sellingPriceOnline: 18500,
    hpp: 4800,
    grossMargin: 68.0,
    portionVolume: 620,
    imageUrl: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=500&q=80',
    ingredientsCost: 3600,
    packagingCost: 800,
    operationalCost: 400,
    recipe: [
      { ingredientId: 'ing-1', name: 'Espresso Blend Kiyaku', quantity: 1, unit: 'shot', costPerUnit: 2000, subtotal: 2000 },
      { ingredientId: 'ing-2', name: 'Susu Segar & Gula Aren Asli', quantity: 0.15, unit: 'liter', costPerUnit: 16000, subtotal: 2400 },
    ],
    toppings: [],
  },
];
