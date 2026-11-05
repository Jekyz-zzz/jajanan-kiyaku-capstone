import { MASTER_INGREDIENTS, IngredientItem, INITIAL_PRODUCTS, ProductItem } from './productHppData';
import { transactionStore, TransactionRecord, PaymentAccountType } from './transactionStore';
import { productStore, calculateUsageCost } from './productStore';

// ============================================================================
// 1. OUTLETS & UNITS DEFINITIONS
// ============================================================================

export const STANDARD_OUTLETS = [
  'Warung Pusat Rumah',
  'CFD Kerkof — Stand 1',
  'CFD Kerkof — Stand 2',
  'CFD Jl. Ibrahim Adjie',
] as const;

export type OutletLocation = typeof STANDARD_OUTLETS[number];
export const DEFAULT_OUTLET: OutletLocation = 'Warung Pusat Rumah';

export type UnitCategory = 'berat' | 'cairan' | 'satuan' | 'kemasan';

export interface UnitOption {
  value: string;
  label: string;
  category: UnitCategory;
}

export const ALL_UNIT_OPTIONS: UnitOption[] = [
  // Kategori: Berat
  { value: 'kg', label: 'Kilogram (Kg)', category: 'berat' },
  { value: 'gram', label: 'Gram (gr)', category: 'berat' },
  // Kategori: Cairan
  { value: 'liter', label: 'Liter (L)', category: 'cairan' },
  { value: 'ml', label: 'Mililiter (ml)', category: 'cairan' },
  // Kategori: Satuan Fisik
  { value: 'butir', label: 'Butir', category: 'satuan' },
  { value: 'pcs', label: 'Pieces (pcs)', category: 'satuan' },
  { value: 'lembar', label: 'Lembar', category: 'satuan' },
  { value: 'batang', label: 'Batang', category: 'satuan' },
  { value: 'ikat', label: 'Ikat', category: 'satuan' },
  // Kategori: Kemasan
  { value: 'bungkus', label: 'Bungkus / Pack', category: 'kemasan' },
  { value: 'botol', label: 'Botol', category: 'kemasan' },
  { value: 'sachet', label: 'Sachet', category: 'kemasan' },
  { value: 'set', label: 'Set', category: 'kemasan' },
];

/**
 * Konversi nilai antar satuan yang kompatibel (Kg <-> Gram, Liter <-> Ml).
 * Jika satuan sama, kembalikan nilai asal. Jika tidak kompatibel, fallback 1:1.
 */
export function convertUnit(quantity: number, fromUnit: string, toUnit: string): number {
  const from = (fromUnit || '').trim().toLowerCase();
  const to = (toUnit || '').trim().toLowerCase();
  if (from === to) return quantity;

  // kg <-> gram (1 kg = 1000 gram)
  if ((from === 'kg' || from === 'kilogram') && (to === 'gram' || to === 'gr' || to === 'g')) {
    return quantity * 1000;
  }
  if ((from === 'gram' || from === 'gr' || from === 'g') && (to === 'kg' || to === 'kilogram')) {
    return quantity / 1000;
  }

  // liter <-> ml (1 liter = 1000 ml)
  if ((from === 'liter' || from === 'l') && (to === 'ml' || to === 'mililiter')) {
    return quantity * 1000;
  }
  if ((from === 'ml' || from === 'mililiter') && (to === 'liter' || to === 'l')) {
    return quantity / 1000;
  }

  return quantity;
}

/**
 * Hitung harga satuan rata-rata tertimbang (Weighted Average Cost Method)
 * Rumus: ((Stok Lama * Harga Lama) + (Stok Baru * Harga Baru)) / Total Stok
 */
export function calculateWeightedAverage(
  existingStock: number,
  existingPrice: number,
  incomingQty: number,
  incomingPrice: number
): number {
  const safeExistingStock = Math.max(0, existingStock);
  const safeIncomingQty = Math.max(0, incomingQty);
  const totalStock = safeExistingStock + safeIncomingQty;

  if (totalStock <= 0) {
    return Math.max(0, incomingPrice || existingPrice || 0);
  }

  const existingValue = safeExistingStock * Math.max(0, existingPrice);
  const incomingValue = safeIncomingQty * Math.max(0, incomingPrice);
  return Math.round((existingValue + incomingValue) / totalStock);
}

// ============================================================================
// 2. DATA MODELS (HYBRID: BAHAN BAKU & BAHAN OLAHAN)
// ============================================================================

export type IngredientCategory = 'Bahan Baku';

export type StockStatus = 'Aman' | 'Stok Menipis' | 'Stok Habis';

/**
 * Model Bahan Baku (Dibeli langsung dari pemasok)
 */
export interface InventoryIngredientItem {
  id: string;
  name: string;
  category: IngredientCategory;
  unit: string; // e.g. kg, gram, liter, butir, pcs
  stockQuantity: number; // Total persediaan seluruh outlet
  outletStocks: Record<string, number>; // Persediaan terpisah per outlet
  minStock: number;
  unitPrice: number; // Harga beli satuan (rata-rata tertimbang)
  supplier?: string;
  expiryDate?: string;
  notes?: string;
  lastUpdated: string;
}

/**
 * Komponen bahan baku yang digunakan dalam bahan olahan
 */
export interface ProcessedCompositionItem {
  ingredientId: string;
  ingredientName: string;
  quantity: number;
  unit: string;
  costPerUnit: number;
  subtotal: number;
}

/**
 * Model Bahan Olahan (Hasil proses olah bahan baku, opsional)
 */
export interface ProcessedIngredientItem {
  id: string;
  name: string;
  category: 'Bahan Olahan';
  unit: string; // e.g. ml, gram, porsi, pcs
  stockQuantity: number; // Total persediaan olahan
  outletStocks: Record<string, number>; // Persediaan terpisah per outlet
  minStock: number;
  costPerUnit: number; // Biaya per satuan hasil olahan (tanpa hitung ganda)
  composition: ProcessedCompositionItem[];
  lastProduced: string;
  notes?: string;
}

/**
 * Model riwayat olah bahan
 */
export interface ProcessingLog {
  id: string;
  date: string;
  processedId: string;
  processedName: string;
  producedQuantity: number;
  unit: string;
  totalCost: number;
  costPerUnit: number;
  outlet: string;
  rawMaterialsUsed: ProcessedCompositionItem[];
  actor: string;
  notes?: string;
}

/**
 * Unified item view untuk pemilihan bahan di Produk & HPP
 */
export interface UnifiedIngredientItem {
  id: string;
  name: string;
  itemType: 'bahan_baku' | 'bahan_olahan';
  category: string;
  unit: string;
  unitPrice: number; // unitPrice untuk bahan baku, costPerUnit untuk bahan olahan
  stockQuantity: number;
  outletStocks: Record<string, number>;
  minStock: number;
  supplier?: string;
  composition?: ProcessedCompositionItem[];
}

export type StockActivityType =
  | 'stok_masuk' // Pembelian / Penambahan manual
  | 'stok_keluar' // Pemakaian manual / rusak / terbuang
  | 'pengolahan_masuk' // Hasil olahan bertambah
  | 'pengolahan_keluar' // Bahan baku terpakai untuk olahan
  | 'penjualan' // Terpotong transaksi kasir POS
  | 'retur_penjualan' // Pengembalian dari pembatalan / refund
  | 'transfer_outlet' // Transfer antar-outlet
  | 'penyesuaian'; // Stock opname / koreksi fisik

export interface StockLog {
  id: string;
  ingredientId: string;
  ingredientName: string;
  itemType?: 'bahan_baku' | 'bahan_olahan';
  date: string; // ISO string
  type: StockActivityType;
  changeAmount: number; // positif (masuk) atau negatif (keluar)
  unit: string;
  stockBefore: number;
  stockAfter: number;
  outlet: string; // Nama outlet
  targetOutlet?: string; // Khusus transfer
  referenceId?: string; // Kode transaksi, PO ref, atau ID olahan
  actor: string;
  notes: string;
}

export type EquipmentCategory =
  | 'Peralatan Produksi'
  | 'Peralatan Penjualan'
  | 'Perlengkapan CFD'
  | 'Peralatan Penyimpanan'
  | 'Perlengkapan Pendukung'
  | 'Lainnya';

export type EquipmentCondition = 'Baik' | 'Perlu Perbaikan' | 'Rusak';

export interface EquipmentItem {
  id: string;
  name: string;
  category: EquipmentCategory;
  totalUnits: number;
  condition: EquipmentCondition;
  storageLocation: string;
  purchaseDate: string;
  purchasePrice?: number;
  supplier?: string;
  notes?: string;
}

export type EquipmentLogType =
  | 'pembelian'
  | 'tambah_unit'
  | 'perawatan'
  | 'kerusakan'
  | 'penyesuaian';

export interface EquipmentLog {
  id: string;
  equipmentId: string;
  equipmentName: string;
  date: string;
  type: EquipmentLogType;
  unitsChange?: number;
  conditionBefore?: EquipmentCondition;
  conditionAfter?: EquipmentCondition;
  cost?: number;
  actor: string;
  notes: string;
}

// Helper status stok
export function getStockStatus(stock: number, minStock: number): StockStatus {
  if (stock <= 0) return 'Stok Habis';
  if (stock <= minStock) return 'Stok Menipis';
  return 'Aman';
}

export function normalizeCategory(_cat?: string): IngredientCategory {
  return 'Bahan Baku';
}

// ============================================================================
// 3. INITIAL DATA (BAHAN BAKU, BAHAN OLAHAN, PERALATAN)
// ============================================================================

export const INITIAL_INGREDIENTS: InventoryIngredientItem[] = MASTER_INGREDIENTS.map((item) => ({
  id: item.id,
  name: item.name,
  category: normalizeCategory(item.category),
  unit: item.unit,
  stockQuantity: item.stockQuantity,
  outletStocks: {
    'Warung Pusat Rumah': Math.round(item.stockQuantity * 0.7),
    'CFD Kerkof — Stand 1': Math.round(item.stockQuantity * 0.2),
    'CFD Kerkof — Stand 2': Math.round(item.stockQuantity * 0.1),
    'CFD Jl. Ibrahim Adjie': 0,
  },
  minStock: item.minStock,
  unitPrice: item.unitPrice,
  supplier: item.supplier,
  lastUpdated: item.lastUpdated || new Date().toISOString().slice(0, 10),
  notes: 'Bahan resep produksi resmi Jajanan Kiyaku',
}));

// Bahan baku tambahan
INITIAL_INGREDIENTS.push(
  {
    id: 'ing-21',
    name: 'Sayuran Sawi Hijau & Kol Segar',
    category: 'Bahan Baku',
    unit: 'kg',
    stockQuantity: 15,
    outletStocks: {
      'Warung Pusat Rumah': 10,
      'CFD Kerkof — Stand 1': 3,
      'CFD Kerkof — Stand 2': 2,
      'CFD Jl. Ibrahim Adjie': 0,
    },
    minStock: 5,
    unitPrice: 12000,
    supplier: 'Pasar Tradisional',
    lastUpdated: new Date().toISOString().slice(0, 10),
    notes: 'Sayuran segar pelengkap seblak prasmanan',
  },
  {
    id: 'ing-22',
    name: 'Susu UHT Fresh & Gula Cair',
    category: 'Bahan Baku',
    unit: 'liter',
    stockQuantity: 20,
    outletStocks: {
      'Warung Pusat Rumah': 14,
      'CFD Kerkof — Stand 1': 4,
      'CFD Kerkof — Stand 2': 2,
      'CFD Jl. Ibrahim Adjie': 0,
    },
    minStock: 8,
    unitPrice: 20000,
    supplier: 'Distributor Dairy',
    lastUpdated: new Date().toISOString().slice(0, 10),
    notes: 'Campuran minuman Matcha dan Cokelat',
  },
  {
    id: 'ing-23',
    name: 'Minyak Goreng Sawit',
    category: 'Bahan Baku',
    unit: 'liter',
    stockQuantity: 30,
    outletStocks: {
      'Warung Pusat Rumah': 20,
      'CFD Kerkof — Stand 1': 5,
      'CFD Kerkof — Stand 2': 5,
      'CFD Jl. Ibrahim Adjie': 0,
    },
    minStock: 10,
    unitPrice: 18000,
    supplier: 'Distributor Sembako',
    lastUpdated: new Date().toISOString().slice(0, 10),
    notes: 'Minyak goreng untuk penggorengan dimsum & takoyaki',
  }
);

/**
 * Data Awal Bahan Olahan (Model Hybrid Kiyaku)
 */
export const INITIAL_PROCESSED_INGREDIENTS: ProcessedIngredientItem[] = [
  {
    id: 'proc-1',
    name: 'Telur Kocok Seblak',
    category: 'Bahan Olahan',
    unit: 'ml',
    stockQuantity: 400,
    outletStocks: {
      'Warung Pusat Rumah': 300,
      'CFD Kerkof — Stand 1': 100,
      'CFD Kerkof — Stand 2': 0,
      'CFD Jl. Ibrahim Adjie': 0,
    },
    minStock: 100,
    costPerUnit: 50, // 10 butir telur @ Rp 2.000 = Rp 20.000 / 400 ml
    composition: [
      {
        ingredientId: 'ing-15',
        ingredientName: 'Telur Ayam Segar',
        quantity: 10,
        unit: 'butir',
        costPerUnit: 2000,
        subtotal: 20000,
      },
    ],
    lastProduced: new Date().toISOString().slice(0, 10),
    notes: 'Kocokan telur ayam segar untuk kuah seblak prasmanan',
  },
  {
    id: 'proc-2',
    name: 'Adonan Takoyaki Siap Masak',
    category: 'Bahan Olahan',
    unit: 'ml',
    stockQuantity: 2000,
    outletStocks: {
      'Warung Pusat Rumah': 1500,
      'CFD Kerkof — Stand 1': 500,
      'CFD Kerkof — Stand 2': 0,
      'CFD Jl. Ibrahim Adjie': 0,
    },
    minStock: 500,
    costPerUnit: 16, // Rp 31.000 / 2000 ml = Rp 15.5 -> Rp 16 / ml
    composition: [
      {
        ingredientId: 'ing-5',
        ingredientName: 'Tepung Takoyaki & Adonan Dashi',
        quantity: 1,
        unit: 'kg',
        costPerUnit: 25000,
        subtotal: 25000,
      },
      {
        ingredientId: 'ing-15',
        ingredientName: 'Telur Ayam Segar',
        quantity: 3,
        unit: 'butir',
        costPerUnit: 2000,
        subtotal: 6000,
      },
    ],
    lastProduced: new Date().toISOString().slice(0, 10),
    notes: 'Adonan basah racikan takoyaki dengan kaldu dashi khas Kiyaku',
  },
  {
    id: 'proc-3',
    name: 'Bumbu Seblak Racik Matang',
    category: 'Bahan Olahan',
    unit: 'gram',
    stockQuantity: 1000,
    outletStocks: {
      'Warung Pusat Rumah': 700,
      'CFD Kerkof — Stand 1': 300,
      'CFD Kerkof — Stand 2': 0,
      'CFD Jl. Ibrahim Adjie': 0,
    },
    minStock: 250,
    costPerUnit: 44, // Rp 44.000 / 1000 gram = Rp 44 / gram
    composition: [
      {
        ingredientId: 'ing-7',
        ingredientName: 'Bumbu Kencur & Rempah Seblak',
        quantity: 1,
        unit: 'kg',
        costPerUnit: 35000,
        subtotal: 35000,
      },
      {
        ingredientId: 'ing-23',
        ingredientName: 'Minyak Goreng Sawit',
        quantity: 0.5,
        unit: 'liter',
        costPerUnit: 18000,
        subtotal: 9000,
      },
    ],
    lastProduced: new Date().toISOString().slice(0, 10),
    notes: 'Bumbu halus tumis harum kencur siap tuang ke wajan seblak',
  },
];

export const INITIAL_EQUIPMENT: EquipmentItem[] = [
  {
    id: 'eq-1',
    name: 'Meja Jualan Lipat Kayu & Aluminium',
    category: 'Peralatan Penjualan',
    totalUnits: 3,
    condition: 'Baik',
    storageLocation: 'Warung Pusat Rumah',
    purchaseDate: '2026-06-15',
    purchasePrice: 650000,
    supplier: 'Sentra Mebel Lipat',
    notes: 'Meja display kasir dan etalase pesanan',
  },
  {
    id: 'eq-2',
    name: 'Booth / Stand CFD Portabel Kiyaku',
    category: 'Perlengkapan CFD',
    totalUnits: 2,
    condition: 'Baik',
    storageLocation: 'CFD Kerkof — Stand 1',
    purchaseDate: '2026-07-02',
    purchasePrice: 2800000,
    supplier: 'Bengkel Booth Custom',
    notes: 'Stand knockdown branding Kiyaku untuk CFD Kerkof',
  },
  {
    id: 'eq-3',
    name: 'Tenda Lipat 3x3 Meter Branding Kiyaku',
    category: 'Perlengkapan CFD',
    totalUnits: 2,
    condition: 'Baik',
    storageLocation: 'CFD Kerkof — Stand 2',
    purchaseDate: '2026-07-05',
    purchasePrice: 1350000,
    supplier: 'Percetakan Tenda Promosi',
    notes: 'Tenda kanopi tahan panas dan hujan untuk CFD',
  },
  {
    id: 'eq-4',
    name: 'Kompor Gas Mawar High Pressure (2 Tungku)',
    category: 'Peralatan Produksi',
    totalUnits: 3,
    condition: 'Baik',
    storageLocation: 'Warung Pusat Rumah',
    purchaseDate: '2026-05-10',
    purchasePrice: 750000,
    supplier: 'Toko Alat Dapur Berkah',
    notes: 'Kompor api besar untuk memasak seblak prasmanan',
  },
  {
    id: 'eq-5',
    name: 'Cetakan Takoyaki Cast Iron 28 Lubang',
    category: 'Peralatan Produksi',
    totalUnits: 4,
    condition: 'Baik',
    storageLocation: 'Warung Pusat Rumah',
    purchaseDate: '2026-06-01',
    purchasePrice: 240000,
    supplier: 'Sentra Cetakan Kue',
    notes: 'Cetakan takoyaki tebal panas merata',
  },
  {
    id: 'eq-6',
    name: 'Tabung Gas LPG 3 Kg (Green Melon)',
    category: 'Perlengkapan Pendukung',
    totalUnits: 6,
    condition: 'Baik',
    storageLocation: 'Warung Pusat Rumah',
    purchaseDate: '2026-03-01',
    purchasePrice: 500000,
    supplier: 'Agen Gas Resmi Pertamina',
    notes: 'Tabung operasional outlet & cadangan dapur',
  },
];

export const INITIAL_STOCK_LOGS: StockLog[] = [];
export const INITIAL_PROCESSING_LOGS: ProcessingLog[] = [];
export const INITIAL_EQUIPMENT_LOGS: EquipmentLog[] = [];

// ============================================================================
// 4. INVENTORY STORE SINGLETON WITH LOCALSTORAGE PERSISTENCE
// ============================================================================

const STORAGE_KEY_INGREDIENTS = 'kiyaku_inventory_ingredients_v3';
const STORAGE_KEY_PROCESSED = 'kiyaku_inventory_processed_v1';
const STORAGE_KEY_STOCK_LOGS = 'kiyaku_inventory_stock_logs_v3';
const STORAGE_KEY_PROCESSING_LOGS = 'kiyaku_inventory_process_logs_v1';
const STORAGE_KEY_EQUIPMENT = 'kiyaku_inventory_equipment_v2';
const STORAGE_KEY_EQUIPMENT_LOGS = 'kiyaku_inventory_eq_logs_v2';
const STORAGE_KEY_TX_DEDUCTED = 'kiyaku_inventory_tx_deducted_v1';

class InventoryStore {
  private ingredients: InventoryIngredientItem[] = [];
  private processedIngredients: ProcessedIngredientItem[] = [];
  private stockLogs: StockLog[] = [];
  private processingLogs: ProcessingLog[] = [];
  private equipment: EquipmentItem[] = [];
  private equipmentLogs: EquipmentLog[] = [];
  private deductedTxCodes: Set<string> = new Set();
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
    this.recalculateAllHpp();
  }

  private loadFromStorage() {
    try {
      // 1. Bahan Baku (with backward compatibility)
      const savedIng =
        localStorage.getItem(STORAGE_KEY_INGREDIENTS) ||
        localStorage.getItem('kiyaku_inventory_ingredients_v2');
      if (savedIng) {
        const parsed = JSON.parse(savedIng);
        // Ensure outletStocks exists and category is standardized to 'Bahan Baku'
        this.ingredients = parsed.map((item: any) => {
          if (!item.outletStocks || Object.keys(item.outletStocks).length === 0) {
            item.outletStocks = {
              'Warung Pusat Rumah': item.stockQuantity || 0,
            };
          }
          item.category = 'Bahan Baku';
          return item;
        });
      } else {
        this.ingredients = INITIAL_INGREDIENTS;
      }

      // 2. Bahan Olahan
      const savedProc = localStorage.getItem(STORAGE_KEY_PROCESSED);
      this.processedIngredients = savedProc ? JSON.parse(savedProc) : INITIAL_PROCESSED_INGREDIENTS;

      // 3. Stock Logs
      const savedLogs =
        localStorage.getItem(STORAGE_KEY_STOCK_LOGS) ||
        localStorage.getItem('kiyaku_inventory_stock_logs_v2');
      this.stockLogs = savedLogs ? JSON.parse(savedLogs) : INITIAL_STOCK_LOGS;

      // 4. Processing Logs
      const savedProcLogs = localStorage.getItem(STORAGE_KEY_PROCESSING_LOGS);
      this.processingLogs = savedProcLogs ? JSON.parse(savedProcLogs) : INITIAL_PROCESSING_LOGS;

      // 5. Equipment
      const savedEq = localStorage.getItem(STORAGE_KEY_EQUIPMENT);
      this.equipment = savedEq ? JSON.parse(savedEq) : INITIAL_EQUIPMENT;

      const savedEqLogs = localStorage.getItem(STORAGE_KEY_EQUIPMENT_LOGS);
      this.equipmentLogs = savedEqLogs ? JSON.parse(savedEqLogs) : INITIAL_EQUIPMENT_LOGS;

      // 6. Deducted TX IDs
      const savedTxDeducted = localStorage.getItem(STORAGE_KEY_TX_DEDUCTED);
      if (savedTxDeducted) {
        this.deductedTxCodes = new Set(JSON.parse(savedTxDeducted));
      }
    } catch {
      this.ingredients = INITIAL_INGREDIENTS;
      this.processedIngredients = INITIAL_PROCESSED_INGREDIENTS;
      this.stockLogs = INITIAL_STOCK_LOGS;
      this.processingLogs = INITIAL_PROCESSING_LOGS;
      this.equipment = INITIAL_EQUIPMENT;
      this.equipmentLogs = INITIAL_EQUIPMENT_LOGS;
    }
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY_INGREDIENTS, JSON.stringify(this.ingredients));
      localStorage.setItem(STORAGE_KEY_PROCESSED, JSON.stringify(this.processedIngredients));
      localStorage.setItem(STORAGE_KEY_STOCK_LOGS, JSON.stringify(this.stockLogs));
      localStorage.setItem(STORAGE_KEY_PROCESSING_LOGS, JSON.stringify(this.processingLogs));
      localStorage.setItem(STORAGE_KEY_EQUIPMENT, JSON.stringify(this.equipment));
      localStorage.setItem(STORAGE_KEY_EQUIPMENT_LOGS, JSON.stringify(this.equipmentLogs));
      localStorage.setItem(
        STORAGE_KEY_TX_DEDUCTED,
        JSON.stringify(Array.from(this.deductedTxCodes))
      );
    } catch {
      // safe fallback
    }
    this.recalculateAllHpp();
    this.notify();
  }

  private recalculateAllHpp() {
    try {
      // Build unified lookup list of all items for HPP recalculation
      const unified = this.getAllUnifiedIngredients();
      productStore.recalculateAllProductsHpp(unified as any);
    } catch {
      // safe fallback
    }
  }

  public subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  // ==========================================================================
  // GETTERS
  // ==========================================================================

  public getIngredients(outletFilter?: string): InventoryIngredientItem[] {
    if (!outletFilter || outletFilter === 'semua') {
      return [...this.ingredients];
    }
    return this.ingredients.map((item) => ({
      ...item,
      stockQuantity: item.outletStocks?.[outletFilter] || 0,
    }));
  }

  public getProcessedIngredients(outletFilter?: string): ProcessedIngredientItem[] {
    if (!outletFilter || outletFilter === 'semua') {
      return [...this.processedIngredients];
    }
    return this.processedIngredients.map((item) => ({
      ...item,
      stockQuantity: item.outletStocks?.[outletFilter] || 0,
    }));
  }

  /**
   * Unified list of both Bahan Baku and Bahan Olahan for Product Form & HPP recipes
   */
  public getAllUnifiedIngredients(outletFilter?: string): UnifiedIngredientItem[] {
    const rawList: UnifiedIngredientItem[] = this.ingredients.map((ing) => ({
      id: ing.id,
      name: ing.name,
      itemType: 'bahan_baku',
      category: ing.category,
      unit: ing.unit,
      unitPrice: ing.unitPrice,
      stockQuantity:
        !outletFilter || outletFilter === 'semua'
          ? ing.stockQuantity
          : ing.outletStocks?.[outletFilter] || 0,
      outletStocks: { ...ing.outletStocks },
      minStock: ing.minStock,
      supplier: ing.supplier,
    }));

    const procList: UnifiedIngredientItem[] = this.processedIngredients.map((proc) => ({
      id: proc.id,
      name: proc.name,
      itemType: 'bahan_olahan',
      category: 'Bahan Olahan',
      unit: proc.unit,
      unitPrice: proc.costPerUnit,
      stockQuantity:
        !outletFilter || outletFilter === 'semua'
          ? proc.stockQuantity
          : proc.outletStocks?.[outletFilter] || 0,
      outletStocks: { ...proc.outletStocks },
      minStock: proc.minStock,
      composition: proc.composition,
    }));

    return [...rawList, ...procList];
  }

  public getStockLogs(outletFilter?: string, activityFilter?: string): StockLog[] {
    return this.stockLogs
      .filter((log) => {
        if (outletFilter && outletFilter !== 'semua' && log.outlet !== outletFilter) {
          return false;
        }
        if (activityFilter && activityFilter !== 'semua' && log.type !== activityFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  public getProcessingLogs(outletFilter?: string): ProcessingLog[] {
    return this.processingLogs
      .filter((log) => {
        if (outletFilter && outletFilter !== 'semua' && log.outlet !== outletFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  public getEquipment(): EquipmentItem[] {
    return [...this.equipment];
  }

  public getEquipmentLogs(): EquipmentLog[] {
    return [...this.equipmentLogs].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }

  public getIngredientById(id: string): InventoryIngredientItem | undefined {
    return this.ingredients.find((item) => item.id === id);
  }

  public getProcessedById(id: string): ProcessedIngredientItem | undefined {
    return this.processedIngredients.find((item) => item.id === id);
  }

  // ==========================================================================
  // BAHAN BAKU ACTIONS
  // ==========================================================================

  /**
   * Tambah Bahan Baku Baru
   */
  public addIngredient(data: {
    name: string;
    category?: IngredientCategory;
    unit: string;
    stockQuantity: number;
    minStock: number;
    unitPrice: number;
    outlet?: string;
    supplier?: string;
    expiryDate?: string;
    notes?: string;
  }): InventoryIngredientItem {
    const newId = `ing-${Date.now().toString().slice(-4)}`;
    const now = new Date().toISOString().slice(0, 10);
    const initialOutlet = data.outlet || DEFAULT_OUTLET;
    const initialQty = Math.max(0, data.stockQuantity);

    const outletStocks: Record<string, number> = {
      [initialOutlet]: initialQty,
    };

    const newItem: InventoryIngredientItem = {
      id: newId,
      name: data.name.trim(),
      category: 'Bahan Baku',
      unit: data.unit.trim().toLowerCase(),
      stockQuantity: initialQty,
      outletStocks,
      minStock: Math.max(0, data.minStock),
      unitPrice: Math.max(0, data.unitPrice),
      supplier: data.supplier?.trim() || undefined,
      expiryDate: data.expiryDate || undefined,
      notes: data.notes?.trim() || undefined,
      lastUpdated: now,
    };

    this.ingredients.unshift(newItem);

    // Initial stock log if > 0
    if (initialQty > 0) {
      this.stockLogs.unshift({
        id: `LOG-${Date.now()}`,
        ingredientId: newItem.id,
        ingredientName: newItem.name,
        itemType: 'bahan_baku',
        date: new Date().toISOString(),
        type: 'stok_masuk',
        changeAmount: initialQty,
        unit: newItem.unit,
        stockBefore: 0,
        stockAfter: initialQty,
        outlet: initialOutlet,
        actor: 'Admin Inventaris',
        notes: 'Pencatatan saldo awal bahan baku baru',
      });
    }

    this.persist();
    return newItem;
  }

  /**
   * Update Bahan Baku
   */
  public updateIngredient(
    id: string,
    data: Partial<Omit<InventoryIngredientItem, 'id'>>
  ): boolean {
    const item = this.ingredients.find((i) => i.id === id);
    if (!item) return false;

    Object.assign(item, data);
    item.lastUpdated = new Date().toISOString().slice(0, 10);

    // Recompute total stock across outlets
    if (item.outletStocks) {
      item.stockQuantity = Object.values(item.outletStocks).reduce((sum, v) => sum + (v || 0), 0);
    }

    this.persist();
    return true;
  }

  /**
   * Hapus Bahan Baku
   */
  public deleteIngredient(id: string): boolean {
    const index = this.ingredients.findIndex((i) => i.id === id);
    if (index === -1) return false;

    this.ingredients.splice(index, 1);
    this.persist();
    return true;
  }

  /**
   * Catat Stok Masuk (Restock / Pembelian Baru)
   * Menggunakan Metode Rata-Rata Tertimbang untuk update unitPrice
   */
  public addStock(
    ingredientId: string,
    amount: number,
    notes: string,
    options?: {
      outlet?: string;
      recordExpense?: boolean;
      paymentAccount?: PaymentAccountType;
      pricePerUnit?: number;
      pic?: string;
      supplier?: string;
    }
  ): boolean {
    const ing = this.ingredients.find((i) => i.id === ingredientId);
    if (!ing || amount <= 0) return false;

    const targetOutlet = options?.outlet || DEFAULT_OUTLET;
    const beforeOutletStock = ing.outletStocks?.[targetOutlet] || 0;
    const afterOutletStock = Number((beforeOutletStock + amount).toFixed(3));

    if (!ing.outletStocks) ing.outletStocks = {};
    ing.outletStocks[targetOutlet] = afterOutletStock;

    // Recalculate total stock
    const beforeTotal = ing.stockQuantity;
    ing.stockQuantity = Object.values(ing.outletStocks).reduce((sum, val) => sum + (val || 0), 0);

    // Weighted average unit price update if pricePerUnit is specified
    if (options?.pricePerUnit && options.pricePerUnit > 0) {
      ing.unitPrice = calculateWeightedAverage(
        beforeTotal,
        ing.unitPrice,
        amount,
        options.pricePerUnit
      );
    }

    ing.lastUpdated = new Date().toISOString().slice(0, 10);
    const logId = `LOG-${Date.now()}`;
    const nowIso = new Date().toISOString();

    this.stockLogs.unshift({
      id: logId,
      ingredientId: ing.id,
      ingredientName: ing.name,
      itemType: 'bahan_baku',
      date: nowIso,
      type: 'stok_masuk',
      changeAmount: amount,
      unit: ing.unit,
      stockBefore: beforeOutletStock,
      stockAfter: afterOutletStock,
      outlet: targetOutlet,
      actor: options?.pic || 'Siti Rahmawati (Pemilik)',
      notes: notes.trim() || 'Pembelian stok bahan baku',
    });

    // Keuangan: Catat pengeluaran jika diminta
    if (options?.recordExpense) {
      const price = options.pricePerUnit || ing.unitPrice;
      const totalExpense = Math.round(amount * price);

      if (totalExpense > 0) {
        transactionStore.recordExpense({
          category: 'Bahan Baku',
          title: `Beli Stok ${ing.name} (${amount} ${ing.unit}) — ${targetOutlet}`,
          amount: totalExpense,
          paymentAccount: options.paymentAccount || 'kas_tunai',
          pic: options.pic || 'Pemilik Usaha',
          outlet: targetOutlet,
          notes: `Stok masuk ref: ${logId}. ${notes}`,
        });
      }
    }

    this.persist();
    return true;
  }

  /**
   * Catat Stok Keluar (Pemakaian manual, rusak, terbuang, penyesuaian)
   */
  public reduceStock(
    ingredientId: string,
    amount: number,
    type: 'pemakaian' | 'rusak' | 'terbuang' | 'penyesuaian' | 'kedaluwarsa' | 'lainnya',
    notes: string,
    actor?: string,
    outlet?: string
  ): boolean {
    const ing = this.ingredients.find((i) => i.id === ingredientId);
    if (!ing || amount <= 0) return false;

    const targetOutlet = outlet || DEFAULT_OUTLET;
    const beforeOutletStock = ing.outletStocks?.[targetOutlet] || 0;
    const afterOutletStock = Math.max(0, Number((beforeOutletStock - amount).toFixed(3)));

    if (!ing.outletStocks) ing.outletStocks = {};
    ing.outletStocks[targetOutlet] = afterOutletStock;

    ing.stockQuantity = Object.values(ing.outletStocks).reduce((sum, val) => sum + (val || 0), 0);
    ing.lastUpdated = new Date().toISOString().slice(0, 10);

    const reasonLabel =
      type === 'rusak'
        ? 'Bahan Rusak'
        : type === 'terbuang' || type === 'kedaluwarsa'
        ? 'Bahan Terbuang / Basi'
        : type === 'pemakaian'
        ? 'Pemakaian Manual Dapur'
        : 'Penyesuaian Keluar';

    this.stockLogs.unshift({
      id: `LOG-${Date.now()}`,
      ingredientId: ing.id,
      ingredientName: ing.name,
      itemType: 'bahan_baku',
      date: new Date().toISOString(),
      type: 'stok_keluar',
      changeAmount: -amount,
      unit: ing.unit,
      stockBefore: beforeOutletStock,
      stockAfter: afterOutletStock,
      outlet: targetOutlet,
      actor: actor || 'Agus Subekti (Dapur)',
      notes: `${reasonLabel}: ${notes.trim()}`,
    });

    this.persist();
    return true;
  }

  /**
   * Penyesuaian Stok Fisik (Stock Opname)
   */
  public adjustStock(
    ingredientId: string,
    actualStock: number,
    reason: string,
    actor?: string,
    outlet?: string
  ): boolean {
    const ing = this.ingredients.find((i) => i.id === ingredientId);
    if (!ing || actualStock < 0) return false;

    const targetOutlet = outlet || DEFAULT_OUTLET;
    const beforeOutletStock = ing.outletStocks?.[targetOutlet] || 0;
    const diff = Number((actualStock - beforeOutletStock).toFixed(3));
    if (diff === 0) return true;

    if (!ing.outletStocks) ing.outletStocks = {};
    ing.outletStocks[targetOutlet] = actualStock;
    ing.stockQuantity = Object.values(ing.outletStocks).reduce((sum, val) => sum + (val || 0), 0);
    ing.lastUpdated = new Date().toISOString().slice(0, 10);

    this.stockLogs.unshift({
      id: `LOG-${Date.now()}`,
      ingredientId: ing.id,
      ingredientName: ing.name,
      itemType: 'bahan_baku',
      date: new Date().toISOString(),
      type: 'penyesuaian',
      changeAmount: diff,
      unit: ing.unit,
      stockBefore: beforeOutletStock,
      stockAfter: actualStock,
      outlet: targetOutlet,
      actor: actor || 'Siti Rahmawati (Pemilik)',
      notes: `Stock Opname: ${reason.trim()} (${diff > 0 ? '+' : ''}${diff} ${ing.unit})`,
    });

    this.persist();
    return true;
  }

  // ==========================================================================
  // BAHAN OLAHAN ACTIONS (PROSES OLAH BAHAN)
  // ==========================================================================

  /**
   * Proses Pengolahan Bahan Baku menjadi Bahan Olahan
   * - Mengurangi stok bahan baku asal pada outlet terkait
   * - Menambah stok bahan olahan pada outlet terkait
   * - Mengalihkan biaya bahan asal ke nilai persediaan olahan (tanpa hitung ganda)
   */
  public processIngredients(params: {
    outlet: string;
    processedId?: string; // Jika menambah stok bahan olahan yang sudah ada
    processedName: string;
    unit: string;
    producedQuantity: number;
    rawMaterials: Array<{
      ingredientId: string;
      quantity: number;
      unit: string;
    }>;
    actor: string;
    notes?: string;
  }): ProcessedIngredientItem | null {
    const { outlet, processedName, unit, producedQuantity, rawMaterials, actor, notes } = params;
    if (producedQuantity <= 0 || rawMaterials.length === 0) return null;

    // 1. Validasi ketersediaan stok bahan baku di outlet
    for (const raw of rawMaterials) {
      const ing = this.ingredients.find((i) => i.id === raw.ingredientId);
      if (!ing) return null;
      const currentOutletStock = ing.outletStocks?.[outlet] || 0;
      // Convert usage quantity to ingredient's base unit
      const convertedUsage = convertUnit(raw.quantity, raw.unit, ing.unit);
      if (currentOutletStock < convertedUsage) {
        return null; // Stok tidak mencukupi
      }
    }

    const processLogId = `PROC-${Date.now()}`;
    const nowIso = new Date().toISOString();
    let totalCostOfRawMaterials = 0;
    const compositionItems: ProcessedCompositionItem[] = [];

    // 2. Potong stok bahan baku asal dan hitung biayanya
    for (const raw of rawMaterials) {
      const ing = this.ingredients.find((i) => i.id === raw.ingredientId)!;
      const convertedUsage = convertUnit(raw.quantity, raw.unit, ing.unit);

      const beforeStock = ing.outletStocks[outlet] || 0;
      const afterStock = Math.max(0, Number((beforeStock - convertedUsage).toFixed(3)));
      ing.outletStocks[outlet] = afterStock;
      ing.stockQuantity = Object.values(ing.outletStocks).reduce((sum, v) => sum + (v || 0), 0);
      ing.lastUpdated = nowIso.slice(0, 10);

      // Hitung subtotal biaya bahan baku
      const subtotal = Math.round(
        calculateUsageCost(ing.unitPrice, ing.unit, raw.quantity, raw.unit)
      );
      totalCostOfRawMaterials += subtotal;

      compositionItems.push({
        ingredientId: ing.id,
        ingredientName: ing.name,
        quantity: raw.quantity,
        unit: raw.unit,
        costPerUnit: ing.unitPrice,
        subtotal,
      });

      // Catat log pengurangan stok bahan baku untuk pengolahan
      this.stockLogs.unshift({
        id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ingredientId: ing.id,
        ingredientName: ing.name,
        itemType: 'bahan_baku',
        date: nowIso,
        type: 'pengolahan_keluar',
        changeAmount: -convertedUsage,
        unit: ing.unit,
        stockBefore: beforeStock,
        stockAfter: afterStock,
        outlet,
        referenceId: processLogId,
        actor,
        notes: `Digunakan untuk pengolahan "${processedName}" (${raw.quantity} ${raw.unit})`,
      });
    }

    // 3. Tambah atau buat bahan olahan baru
    const calculatedCostPerUnit = Math.round(totalCostOfRawMaterials / producedQuantity);
    let targetProcessed = params.processedId
      ? this.processedIngredients.find((p) => p.id === params.processedId)
      : this.processedIngredients.find(
          (p) => p.name.trim().toLowerCase() === processedName.trim().toLowerCase()
        );

    if (targetProcessed) {
      // Perbarui stok dan hitung biaya per satuan rata-rata tertimbang
      const beforeOutletStock = targetProcessed.outletStocks?.[outlet] || 0;
      const afterOutletStock = Number((beforeOutletStock + producedQuantity).toFixed(3));

      if (!targetProcessed.outletStocks) targetProcessed.outletStocks = {};
      targetProcessed.outletStocks[outlet] = afterOutletStock;

      const beforeTotal = targetProcessed.stockQuantity;
      targetProcessed.stockQuantity = Object.values(targetProcessed.outletStocks).reduce(
        (sum, v) => sum + (v || 0),
        0
      );

      // Weighted average cost per unit
      targetProcessed.costPerUnit = calculateWeightedAverage(
        beforeTotal,
        targetProcessed.costPerUnit,
        producedQuantity,
        calculatedCostPerUnit
      );
      targetProcessed.composition = compositionItems;
      targetProcessed.lastProduced = nowIso.slice(0, 10);
      if (notes) targetProcessed.notes = notes;

      // Log penambahan hasil olahan
      this.stockLogs.unshift({
        id: `LOG-${Date.now()}`,
        ingredientId: targetProcessed.id,
        ingredientName: targetProcessed.name,
        itemType: 'bahan_olahan',
        date: nowIso,
        type: 'pengolahan_masuk',
        changeAmount: producedQuantity,
        unit: targetProcessed.unit,
        stockBefore: beforeOutletStock,
        stockAfter: afterOutletStock,
        outlet,
        referenceId: processLogId,
        actor,
        notes: `Hasil olah bahan: ${producedQuantity} ${targetProcessed.unit} (Biaya Rp ${calculatedCostPerUnit}/${targetProcessed.unit})`,
      });
    } else {
      // Buat baru
      const newId = `proc-${Date.now().toString().slice(-4)}`;
      targetProcessed = {
        id: newId,
        name: processedName.trim(),
        category: 'Bahan Olahan',
        unit: unit.trim().toLowerCase(),
        stockQuantity: producedQuantity,
        outletStocks: {
          [outlet]: producedQuantity,
        },
        minStock: Math.round(producedQuantity * 0.2) || 10,
        costPerUnit: calculatedCostPerUnit,
        composition: compositionItems,
        lastProduced: nowIso.slice(0, 10),
        notes: notes?.trim() || undefined,
      };

      this.processedIngredients.unshift(targetProcessed);

      this.stockLogs.unshift({
        id: `LOG-${Date.now()}`,
        ingredientId: targetProcessed.id,
        ingredientName: targetProcessed.name,
        itemType: 'bahan_olahan',
        date: nowIso,
        type: 'pengolahan_masuk',
        changeAmount: producedQuantity,
        unit: targetProcessed.unit,
        stockBefore: 0,
        stockAfter: producedQuantity,
        outlet,
        referenceId: processLogId,
        actor,
        notes: `Batch pertama bahan olahan baru (Biaya Rp ${calculatedCostPerUnit}/${targetProcessed.unit})`,
      });
    }

    // 4. Catat Processing Log
    this.processingLogs.unshift({
      id: processLogId,
      date: nowIso,
      processedId: targetProcessed.id,
      processedName: targetProcessed.name,
      producedQuantity,
      unit: targetProcessed.unit,
      totalCost: totalCostOfRawMaterials,
      costPerUnit: targetProcessed.costPerUnit,
      outlet,
      rawMaterialsUsed: compositionItems,
      actor,
      notes: notes?.trim() || undefined,
    });

    this.persist();
    return targetProcessed;
  }

  /**
   * Kurangi stok bahan olahan manual (rusak / basi / terbuang)
   */
  public reduceProcessedStock(
    id: string,
    amount: number,
    type: 'pemakaian' | 'rusak' | 'terbuang' | 'penyesuaian',
    notes: string,
    actor?: string,
    outlet?: string
  ): boolean {
    const item = this.processedIngredients.find((p) => p.id === id);
    if (!item || amount <= 0) return false;

    const targetOutlet = outlet || DEFAULT_OUTLET;
    const beforeStock = item.outletStocks?.[targetOutlet] || 0;
    const afterStock = Math.max(0, Number((beforeStock - amount).toFixed(3)));

    if (!item.outletStocks) item.outletStocks = {};
    item.outletStocks[targetOutlet] = afterStock;
    item.stockQuantity = Object.values(item.outletStocks).reduce((sum, v) => sum + (v || 0), 0);

    const reasonLabel =
      type === 'rusak'
        ? 'Olahan Rusak'
        : type === 'terbuang'
        ? 'Olahan Basi / Terbuang'
        : type === 'pemakaian'
        ? 'Pemakaian Olahan Non-Kasir'
        : 'Penyesuaian Olahan';

    this.stockLogs.unshift({
      id: `LOG-${Date.now()}`,
      ingredientId: item.id,
      ingredientName: item.name,
      itemType: 'bahan_olahan',
      date: new Date().toISOString(),
      type: 'stok_keluar',
      changeAmount: -amount,
      unit: item.unit,
      stockBefore: beforeStock,
      stockAfter: afterStock,
      outlet: targetOutlet,
      actor: actor || 'Staf Dapur',
      notes: `${reasonLabel}: ${notes.trim()}`,
    });

    this.persist();
    return true;
  }

  /**
   * Penyesuaian stok bahan olahan (Opname)
   */
  public adjustProcessedStock(
    id: string,
    actualStock: number,
    reason: string,
    actor?: string,
    outlet?: string
  ): boolean {
    const item = this.processedIngredients.find((p) => p.id === id);
    if (!item || actualStock < 0) return false;

    const targetOutlet = outlet || DEFAULT_OUTLET;
    const beforeStock = item.outletStocks?.[targetOutlet] || 0;
    const diff = Number((actualStock - beforeStock).toFixed(3));
    if (diff === 0) return true;

    if (!item.outletStocks) item.outletStocks = {};
    item.outletStocks[targetOutlet] = actualStock;
    item.stockQuantity = Object.values(item.outletStocks).reduce((sum, v) => sum + (v || 0), 0);

    this.stockLogs.unshift({
      id: `LOG-${Date.now()}`,
      ingredientId: item.id,
      ingredientName: item.name,
      itemType: 'bahan_olahan',
      date: new Date().toISOString(),
      type: 'penyesuaian',
      changeAmount: diff,
      unit: item.unit,
      stockBefore: beforeStock,
      stockAfter: actualStock,
      outlet: targetOutlet,
      actor: actor || 'Siti Rahmawati (Pemilik)',
      notes: `Stock Opname Olahan: ${reason.trim()} (${diff > 0 ? '+' : ''}${diff} ${item.unit})`,
    });

    this.persist();
    return true;
  }

  /**
   * Hapus Bahan Olahan
   */
  public deleteProcessedIngredient(id: string): boolean {
    const idx = this.processedIngredients.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    this.processedIngredients.splice(idx, 1);
    this.persist();
    return true;
  }

  // ==========================================================================
  // TRANSFER STOK ANTAR-OUTLET
  // ==========================================================================

  /**
   * Transfer Stok Antar-Outlet
   * Mengurangi stok di outlet asal, menambah di outlet tujuan.
   * Tidak mempengaruhi kas atau dihitung sebagai penjualan/pembelian.
   */
  public transferStock(params: {
    itemType: 'bahan_baku' | 'bahan_olahan';
    itemId: string;
    fromOutlet: string;
    toOutlet: string;
    amount: number;
    notes?: string;
    actor?: string;
  }): boolean {
    const { itemType, itemId, fromOutlet, toOutlet, amount, notes, actor } = params;
    if (amount <= 0 || fromOutlet === toOutlet) return false;

    const nowIso = new Date().toISOString();
    const transferRef = `TRF-${Date.now()}`;

    if (itemType === 'bahan_baku') {
      const ing = this.ingredients.find((i) => i.id === itemId);
      if (!ing) return false;

      const fromStock = ing.outletStocks?.[fromOutlet] || 0;
      if (fromStock < amount) return false; // Stok asal tidak mencukupi

      const toStock = ing.outletStocks?.[toOutlet] || 0;

      ing.outletStocks[fromOutlet] = Number((fromStock - amount).toFixed(3));
      ing.outletStocks[toOutlet] = Number((toStock + amount).toFixed(3));
      ing.lastUpdated = nowIso.slice(0, 10);

      // Log Outlet Asal (Keluar Transfer)
      this.stockLogs.unshift({
        id: `LOG-${Date.now()}-1`,
        ingredientId: ing.id,
        ingredientName: ing.name,
        itemType: 'bahan_baku',
        date: nowIso,
        type: 'transfer_outlet',
        changeAmount: -amount,
        unit: ing.unit,
        stockBefore: fromStock,
        stockAfter: ing.outletStocks[fromOutlet],
        outlet: fromOutlet,
        targetOutlet: toOutlet,
        referenceId: transferRef,
        actor: actor || 'Staf Logistik',
        notes: `Transfer ke ${toOutlet}. ${notes || ''}`,
      });

      // Log Outlet Tujuan (Masuk Transfer)
      this.stockLogs.unshift({
        id: `LOG-${Date.now()}-2`,
        ingredientId: ing.id,
        ingredientName: ing.name,
        itemType: 'bahan_baku',
        date: nowIso,
        type: 'transfer_outlet',
        changeAmount: amount,
        unit: ing.unit,
        stockBefore: toStock,
        stockAfter: ing.outletStocks[toOutlet],
        outlet: toOutlet,
        targetOutlet: fromOutlet,
        referenceId: transferRef,
        actor: actor || 'Staf Logistik',
        notes: `Transfer diterima dari ${fromOutlet}. ${notes || ''}`,
      });
    } else {
      const proc = this.processedIngredients.find((p) => p.id === itemId);
      if (!proc) return false;

      const fromStock = proc.outletStocks?.[fromOutlet] || 0;
      if (fromStock < amount) return false;

      const toStock = proc.outletStocks?.[toOutlet] || 0;

      proc.outletStocks[fromOutlet] = Number((fromStock - amount).toFixed(3));
      proc.outletStocks[toOutlet] = Number((toStock + amount).toFixed(3));

      // Log Asal
      this.stockLogs.unshift({
        id: `LOG-${Date.now()}-1`,
        ingredientId: proc.id,
        ingredientName: proc.name,
        itemType: 'bahan_olahan',
        date: nowIso,
        type: 'transfer_outlet',
        changeAmount: -amount,
        unit: proc.unit,
        stockBefore: fromStock,
        stockAfter: proc.outletStocks[fromOutlet],
        outlet: fromOutlet,
        targetOutlet: toOutlet,
        referenceId: transferRef,
        actor: actor || 'Staf Logistik',
        notes: `Transfer olahan ke ${toOutlet}. ${notes || ''}`,
      });

      // Log Tujuan
      this.stockLogs.unshift({
        id: `LOG-${Date.now()}-2`,
        ingredientId: proc.id,
        ingredientName: proc.name,
        itemType: 'bahan_olahan',
        date: nowIso,
        type: 'transfer_outlet',
        changeAmount: amount,
        unit: proc.unit,
        stockBefore: toStock,
        stockAfter: proc.outletStocks[toOutlet],
        outlet: toOutlet,
        targetOutlet: fromOutlet,
        referenceId: transferRef,
        actor: actor || 'Staf Logistik',
        notes: `Transfer olahan diterima dari ${fromOutlet}. ${notes || ''}`,
      });
    }

    this.persist();
    return true;
  }

  // ==========================================================================
  // PERSIAPAN INTEGRASI PENGURANGAN STOK OTOMATIS DARI TRANSAKSI KASIR POS
  // ==========================================================================

  /**
   * Cek ketersediaan stok bahan di outlet sebelum transaksi diselesaikan
   */
  public checkStockAvailability(
    items: Array<{ productId: string; quantity: number; toppings?: any[] }>,
    outlet: string = DEFAULT_OUTLET
  ): {
    isAvailable: boolean;
    missingItems: Array<{
      name: string;
      required: number;
      available: number;
      unit: string;
    }>;
  } {
    const requiredMap = new Map<string, { name: string; required: number; unit: string }>();

    items.forEach((item) => {
      const product =
        productStore.getProductById(item.productId) ||
        INITIAL_PRODUCTS.find((p) => p.id === item.productId);
      if (!product) return;

      const qtyMult = item.quantity || 1;

      // Check base recipe
      if (product.recipe) {
        product.recipe.forEach((rec) => {
          const prev = requiredMap.get(rec.ingredientId) || {
            name: rec.name,
            required: 0,
            unit: rec.unit,
          };
          prev.required += rec.quantity * qtyMult;
          requiredMap.set(rec.ingredientId, prev);
        });
      }

      // Check toppings
      if (item.toppings && product.toppings) {
        item.toppings.forEach((top) => {
          const masterTop = product.toppings?.find((t) => t.id === top.id);
          if (masterTop && masterTop.ingredientId) {
            const topDose = masterTop.quantity || 1;
            const topQty = top.quantity || 1;
            const prev = requiredMap.get(masterTop.ingredientId) || {
              name: masterTop.ingredientName || top.name,
              required: 0,
              unit: masterTop.ingredientUnit || masterTop.unit,
            };
            prev.required += topDose * topQty * qtyMult;
            requiredMap.set(masterTop.ingredientId, prev);
          }
        });
      }
    });

    const missingItems: Array<{
      name: string;
      required: number;
      available: number;
      unit: string;
    }> = [];

    requiredMap.forEach((val, id) => {
      // Cari di bahan baku atau bahan olahan
      const raw = this.ingredients.find((i) => i.id === id);
      const proc = this.processedIngredients.find((p) => p.id === id);

      const targetStock = raw
        ? raw.outletStocks?.[outlet] || 0
        : proc
        ? proc.outletStocks?.[outlet] || 0
        : 0;

      const baseUnit = raw ? raw.unit : proc ? proc.unit : val.unit;
      const convertedReq = convertUnit(val.required, val.unit, baseUnit);

      if (targetStock < convertedReq) {
        missingItems.push({
          name: val.name,
          required: Number(convertedReq.toFixed(2)),
          available: Number(targetStock.toFixed(2)),
          unit: baseUnit,
        });
      }
    });

    return {
      isAvailable: missingItems.length === 0,
      missingItems,
    };
  }

  /**
   * Kurangi stok otomatis saat transaksi POS selesai/lunas
   * - Menghindari pemotongan ganda dengan tracking deductedTxCodes
   * - Memotong stok bahan baku dan bahan olahan sesuai resep produk
   * - Memotong stok pada outlet yang dipilih transaksi
   */
  public deductStockForTransaction(tx: TransactionRecord): boolean {
    if (!tx || !tx.items || tx.items.length === 0) return false;

    // Pastikan hanya transaksi yang statusnya selesai / lunas yang memotong stok
    if (tx.status !== 'selesai' && tx.status !== 'lunas') return false;

    // Cegah pemotongan ganda
    if (this.deductedTxCodes.has(tx.code)) return false;

    const txOutlet = tx.outlet || DEFAULT_OUTLET;
    const nowIso = new Date().toISOString();
    let anyDeducted = false;

    tx.items.forEach((item) => {
      const product =
        productStore.getProductById(item.productId) ||
        INITIAL_PRODUCTS.find((p) => p.id === item.productId);
      if (!product) return;

      const qtyMultiplier = item.quantity || 1;

      // 1. Potong bahan dari resep produk dasar
      if (product.recipe && product.recipe.length > 0) {
        product.recipe.forEach((rec) => {
          // Cek apakah bahan baku atau bahan olahan
          const raw = this.ingredients.find((i) => i.id === rec.ingredientId);
          const proc = this.processedIngredients.find((p) => p.id === rec.ingredientId);

          if (raw) {
            const convertedDeduction = convertUnit(rec.quantity * qtyMultiplier, rec.unit, raw.unit);
            const before = raw.outletStocks?.[txOutlet] || 0;
            const after = Math.max(0, Number((before - convertedDeduction).toFixed(3)));

            if (!raw.outletStocks) raw.outletStocks = {};
            raw.outletStocks[txOutlet] = after;
            raw.stockQuantity = Object.values(raw.outletStocks).reduce((sum, v) => sum + (v || 0), 0);
            raw.lastUpdated = nowIso.slice(0, 10);

            this.stockLogs.unshift({
              id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              ingredientId: raw.id,
              ingredientName: raw.name,
              itemType: 'bahan_baku',
              date: nowIso,
              type: 'penjualan',
              changeAmount: -convertedDeduction,
              unit: raw.unit,
              stockBefore: before,
              stockAfter: after,
              outlet: txOutlet,
              referenceId: tx.code,
              actor: tx.actor || 'Kasir Outlet',
              notes: `Penjualan ${qtyMultiplier}x ${product.name} (${tx.code})`,
            });
            anyDeducted = true;
          } else if (proc) {
            const convertedDeduction = convertUnit(rec.quantity * qtyMultiplier, rec.unit, proc.unit);
            const before = proc.outletStocks?.[txOutlet] || 0;
            const after = Math.max(0, Number((before - convertedDeduction).toFixed(3)));

            if (!proc.outletStocks) proc.outletStocks = {};
            proc.outletStocks[txOutlet] = after;
            proc.stockQuantity = Object.values(proc.outletStocks).reduce((sum, v) => sum + (v || 0), 0);

            this.stockLogs.unshift({
              id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              ingredientId: proc.id,
              ingredientName: proc.name,
              itemType: 'bahan_olahan',
              date: nowIso,
              type: 'penjualan',
              changeAmount: -convertedDeduction,
              unit: proc.unit,
              stockBefore: before,
              stockAfter: after,
              outlet: txOutlet,
              referenceId: tx.code,
              actor: tx.actor || 'Kasir Outlet',
              notes: `Penjualan olahan: ${product.name} (${tx.code})`,
            });
            anyDeducted = true;
          }
        });
      }

      // 2. Potong bahan dari topping yang dibeli
      if (item.toppings && item.toppings.length > 0 && product.toppings) {
        item.toppings.forEach((topItem) => {
          const masterTopping = product.toppings?.find((t) => t.id === topItem.id);
          if (!masterTopping || !masterTopping.ingredientId) return;

          const raw = this.ingredients.find((i) => i.id === masterTopping.ingredientId);
          const proc = this.processedIngredients.find((p) => p.id === masterTopping.ingredientId);

          const topDose = masterTopping.quantity || 1;
          const topQty = topItem.quantity || 1;
          const totalUsage = topDose * topQty * qtyMultiplier;

          if (raw) {
            const converted = convertUnit(
              totalUsage,
              masterTopping.ingredientUnit || raw.unit,
              raw.unit
            );
            const before = raw.outletStocks?.[txOutlet] || 0;
            const after = Math.max(0, Number((before - converted).toFixed(3)));

            if (!raw.outletStocks) raw.outletStocks = {};
            raw.outletStocks[txOutlet] = after;
            raw.stockQuantity = Object.values(raw.outletStocks).reduce((sum, v) => sum + (v || 0), 0);
            raw.lastUpdated = nowIso.slice(0, 10);

            this.stockLogs.unshift({
              id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              ingredientId: raw.id,
              ingredientName: raw.name,
              itemType: 'bahan_baku',
              date: nowIso,
              type: 'penjualan',
              changeAmount: -converted,
              unit: raw.unit,
              stockBefore: before,
              stockAfter: after,
              outlet: txOutlet,
              referenceId: tx.code,
              actor: tx.actor || 'Kasir Outlet',
              notes: `Topping Seblak: ${topItem.name} (${tx.code})`,
            });
            anyDeducted = true;
          } else if (proc) {
            const converted = convertUnit(
              totalUsage,
              masterTopping.ingredientUnit || proc.unit,
              proc.unit
            );
            const before = proc.outletStocks?.[txOutlet] || 0;
            const after = Math.max(0, Number((before - converted).toFixed(3)));

            if (!proc.outletStocks) proc.outletStocks = {};
            proc.outletStocks[txOutlet] = after;
            proc.stockQuantity = Object.values(proc.outletStocks).reduce((sum, v) => sum + (v || 0), 0);

            this.stockLogs.unshift({
              id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              ingredientId: proc.id,
              ingredientName: proc.name,
              itemType: 'bahan_olahan',
              date: nowIso,
              type: 'penjualan',
              changeAmount: -converted,
              unit: proc.unit,
              stockBefore: before,
              stockAfter: after,
              outlet: txOutlet,
              referenceId: tx.code,
              actor: tx.actor || 'Kasir Outlet',
              notes: `Topping Olahan: ${topItem.name} (${tx.code})`,
            });
            anyDeducted = true;
          }
        });
      }
    });

    if (anyDeducted) {
      this.deductedTxCodes.add(tx.code);
      this.persist();
    }
    return anyDeducted;
  }

  /**
   * Kembalikan stok saat transaksi dibatalkan / direfund
   */
  public revertStockForTransaction(
    tx: TransactionRecord,
    options?: { returnCondition?: 'baik' | 'rusak'; notes?: string }
  ): boolean {
    if (!tx || !tx.items || tx.items.length === 0) return false;
    if (!this.deductedTxCodes.has(tx.code)) return false;

    // Jika kondisi barang rusak, jangan kembalikan stok fisik, tapi tandai
    const isGoodsDamaged = options?.returnCondition === 'rusak';
    const txOutlet = tx.outlet || DEFAULT_OUTLET;
    const nowIso = new Date().toISOString();
    let anyReverted = false;

    if (!isGoodsDamaged) {
      tx.items.forEach((item) => {
        const product =
          productStore.getProductById(item.productId) ||
          INITIAL_PRODUCTS.find((p) => p.id === item.productId);
        if (!product) return;

        const qtyMult = item.quantity || 1;

        if (product.recipe) {
          product.recipe.forEach((rec) => {
            const raw = this.ingredients.find((i) => i.id === rec.ingredientId);
            const proc = this.processedIngredients.find((p) => p.id === rec.ingredientId);

            if (raw) {
              const converted = convertUnit(rec.quantity * qtyMult, rec.unit, raw.unit);
              const before = raw.outletStocks?.[txOutlet] || 0;
              const after = Number((before + converted).toFixed(3));

              if (!raw.outletStocks) raw.outletStocks = {};
              raw.outletStocks[txOutlet] = after;
              raw.stockQuantity = Object.values(raw.outletStocks).reduce((sum, v) => sum + (v || 0), 0);

              this.stockLogs.unshift({
                id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                ingredientId: raw.id,
                ingredientName: raw.name,
                itemType: 'bahan_baku',
                date: nowIso,
                type: 'retur_penjualan',
                changeAmount: converted,
                unit: raw.unit,
                stockBefore: before,
                stockAfter: after,
                outlet: txOutlet,
                referenceId: tx.code,
                actor: 'Supervisor / Kasir',
                notes: `Retur pembatalan transaksi ${tx.code}`,
              });
              anyReverted = true;
            } else if (proc) {
              const converted = convertUnit(rec.quantity * qtyMult, rec.unit, proc.unit);
              const before = proc.outletStocks?.[txOutlet] || 0;
              const after = Number((before + converted).toFixed(3));

              if (!proc.outletStocks) proc.outletStocks = {};
              proc.outletStocks[txOutlet] = after;
              proc.stockQuantity = Object.values(proc.outletStocks).reduce((sum, v) => sum + (v || 0), 0);

              this.stockLogs.unshift({
                id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                ingredientId: proc.id,
                ingredientName: proc.name,
                itemType: 'bahan_olahan',
                date: nowIso,
                type: 'retur_penjualan',
                changeAmount: converted,
                unit: proc.unit,
                stockBefore: before,
                stockAfter: after,
                outlet: txOutlet,
                referenceId: tx.code,
                actor: 'Supervisor / Kasir',
                notes: `Retur pembatalan transaksi olahan ${tx.code}`,
              });
              anyReverted = true;
            }
          });
        }
      });
    }

    this.deductedTxCodes.delete(tx.code);
    this.persist();
    return anyReverted;
  }

  // ==========================================================================
  // PERALATAN (EQUIPMENT) ACTIONS - PRESERVED
  // ==========================================================================

  public addEquipment(
    data: {
      name: string;
      category: EquipmentCategory;
      totalUnits: number;
      condition: EquipmentCondition;
      storageLocation: string;
      purchaseDate?: string;
      purchasePrice?: number;
      supplier?: string;
      notes?: string;
    },
    financialIntegration?: {
      recordExpense: boolean;
      paymentAccount: PaymentAccountType;
      pic?: string;
    }
  ): EquipmentItem {
    const newId = `eq-${Date.now().toString().slice(-4)}`;
    const nowIso = new Date().toISOString();

    const newItem: EquipmentItem = {
      id: newId,
      name: data.name.trim(),
      category: data.category,
      totalUnits: Math.max(1, data.totalUnits),
      condition: data.condition,
      storageLocation: data.storageLocation.trim() || 'Warung Pusat Rumah',
      purchaseDate: data.purchaseDate || nowIso.slice(0, 10),
      purchasePrice: data.purchasePrice ? Math.max(0, data.purchasePrice) : undefined,
      supplier: data.supplier?.trim() || undefined,
      notes: data.notes?.trim() || undefined,
    };

    this.equipment.unshift(newItem);

    this.equipmentLogs.unshift({
      id: `EQ-LOG-${Date.now()}`,
      equipmentId: newItem.id,
      equipmentName: newItem.name,
      date: nowIso,
      type: 'pembelian',
      unitsChange: newItem.totalUnits,
      conditionAfter: newItem.condition,
      cost: (newItem.purchasePrice || 0) * newItem.totalUnits,
      actor: financialIntegration?.pic || 'Siti Rahmawati (Pemilik)',
      notes: `Pencatatan aset peralatan baru (${newItem.totalUnits} unit di ${newItem.storageLocation})`,
    });

    if (financialIntegration?.recordExpense && newItem.purchasePrice && newItem.purchasePrice > 0) {
      const totalExpense = newItem.purchasePrice * newItem.totalUnits;
      transactionStore.recordExpense({
        category: 'Peralatan',
        title: `Beli Aset: ${newItem.name} (${newItem.totalUnits} unit)`,
        amount: totalExpense,
        paymentAccount: financialIntegration.paymentAccount,
        pic: financialIntegration.pic || 'Pemilik Usaha',
        outlet: newItem.storageLocation,
        notes: `Pembelian inventaris peralatan ref: ${newId}`,
      });
    }

    this.persist();
    return newItem;
  }

  public updateEquipment(id: string, data: Partial<Omit<EquipmentItem, 'id'>>): boolean {
    const item = this.equipment.find((e) => e.id === id);
    if (!item) return false;

    Object.assign(item, data);
    this.persist();
    return true;
  }

  public deleteEquipment(id: string): boolean {
    const index = this.equipment.findIndex((e) => e.id === id);
    if (index === -1) return false;

    this.equipment.splice(index, 1);
    this.persist();
    return true;
  }

  public recordEquipmentMaintenance(
    equipmentId: string,
    notes: string,
    cost?: number,
    financialIntegration?: {
      recordExpense: boolean;
      paymentAccount: PaymentAccountType;
      pic?: string;
    }
  ): boolean {
    const eq = this.equipment.find((e) => e.id === equipmentId);
    if (!eq) return false;

    const condBefore = eq.condition;
    const conditionAfter: EquipmentCondition = 'Baik';
    eq.condition = conditionAfter;

    const logId = `EQ-LOG-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const finalCost = cost && cost > 0 ? cost : 0;

    this.equipmentLogs.unshift({
      id: logId,
      equipmentId: eq.id,
      equipmentName: eq.name,
      date: nowIso,
      type: 'perawatan',
      conditionBefore: condBefore,
      conditionAfter: conditionAfter,
      cost: finalCost > 0 ? finalCost : undefined,
      actor: financialIntegration?.pic || 'Teknisi Operasional',
      notes: notes.trim() || 'Servis rutin & pemeliharaan peralatan',
    });

    if (financialIntegration?.recordExpense && finalCost > 0) {
      transactionStore.recordExpense({
        category: 'Operasional',
        title: `Biaya Servis: ${eq.name}`,
        amount: finalCost,
        paymentAccount: financialIntegration.paymentAccount,
        pic: financialIntegration.pic || 'Staf Operasional',
        outlet: eq.storageLocation,
        notes: `Servis peralatan ref: ${logId}. ${notes}`,
      });
    }

    this.persist();
    return true;
  }

  public recordEquipmentDamage(
    equipmentId: string,
    condition: 'Perlu Perbaikan' | 'Rusak',
    notes: string,
    actor?: string
  ): boolean {
    const eq = this.equipment.find((e) => e.id === equipmentId);
    if (!eq) return false;

    const condBefore = eq.condition;
    eq.condition = condition;

    this.equipmentLogs.unshift({
      id: `EQ-LOG-${Date.now()}`,
      equipmentId: eq.id,
      equipmentName: eq.name,
      date: new Date().toISOString(),
      type: 'kerusakan',
      conditionBefore: condBefore,
      conditionAfter: condition,
      actor: actor || 'Staf Outlet',
      notes: `Laporan kerusakan (${condition}): ${notes.trim()}`,
    });

    this.persist();
    return true;
  }

  public adjustEquipmentUnits(
    equipmentId: string,
    actualUnits: number,
    reason: string,
    actor?: string
  ): boolean {
    const eq = this.equipment.find((e) => e.id === equipmentId);
    if (!eq || actualUnits < 0) return false;

    const before = eq.totalUnits;
    const diff = actualUnits - before;
    if (diff === 0) return true;

    eq.totalUnits = actualUnits;

    this.equipmentLogs.unshift({
      id: `EQ-LOG-${Date.now()}`,
      equipmentId: eq.id,
      equipmentName: eq.name,
      date: new Date().toISOString(),
      type: 'penyesuaian',
      unitsChange: diff,
      actor: actor || 'Siti Rahmawati (Pemilik)',
      notes: `Opname Aset: ${reason.trim()} (${diff > 0 ? '+' : ''}${diff} unit)`,
    });

    this.persist();
    return true;
  }
}

export const inventoryStore = new InventoryStore();
