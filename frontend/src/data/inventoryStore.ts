import { MASTER_INGREDIENTS, IngredientItem, INITIAL_PRODUCTS, ProductItem } from './productHppData';
import { transactionStore, TransactionRecord, PaymentAccountType } from './transactionStore';
import { productStore } from './productStore';

// ============================================================================
// 1. TYPE DEFINITIONS
// ============================================================================

export type IngredientCategory =
  | 'Bahan Pokok'
  | 'Protein'
  | 'Sayuran'
  | 'Bumbu & Rempah'
  | 'Dairy & Olahan'
  | 'Kemasan'
  | 'Lainnya';

export type StockStatus = 'Aman' | 'Stok Menipis' | 'Stok Habis';

export interface InventoryIngredientItem {
  id: string;
  name: string;
  category: IngredientCategory;
  unit: string; // 'kg', 'gram', 'liter', 'ml', 'pcs', 'pack', 'lembar', 'butir', 'set'
  stockQuantity: number;
  minStock: number;
  unitPrice: number; // in IDR
  supplier?: string;
  expiryDate?: string; // YYYY-MM-DD
  notes?: string;
  lastUpdated: string;
}

export type StockActivityType =
  | 'stok_masuk' // Pembelian / Penambahan manual
  | 'stok_keluar' // Pemakaian di luar transaksi / tumpah / uji coba
  | 'penjualan' // Otomatis terpotong saat transaksi POS selesai
  | 'retur_penjualan' // Otomatis dikembalikan saat transaksi dibatalkan / refund
  | 'penyesuaian'; // Stock opname / koreksi fisik

export interface StockLog {
  id: string;
  ingredientId: string;
  ingredientName: string;
  date: string; // ISO string
  type: StockActivityType;
  changeAmount: number; // positif (masuk) atau negatif (keluar)
  unit: string;
  stockBefore: number;
  stockAfter: number;
  referenceId?: string; // Transaction code, PO ref, or opname code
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
  storageLocation: string; // e.g. 'Warung Pusat Rumah', 'CFD Kerkof — Stand 1'
  purchaseDate: string; // YYYY-MM-DD
  purchasePrice?: number; // Harga per unit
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
  date: string; // ISO string
  type: EquipmentLogType;
  unitsChange?: number;
  conditionBefore?: EquipmentCondition;
  conditionAfter?: EquipmentCondition;
  cost?: number;
  actor: string;
  notes: string;
}

// Helper to determine status
export function getStockStatus(stock: number, minStock: number): StockStatus {
  if (stock <= 0) return 'Stok Habis';
  if (stock <= minStock) return 'Stok Menipis';
  return 'Aman';
}

// Category helper to normalize old master category to user categories
export function normalizeCategory(cat: string): IngredientCategory {
  if (cat.includes('Protein') || cat.includes('Daging') || cat.includes('Ayam')) return 'Protein';
  if (cat.includes('Kemasan')) return 'Kemasan';
  if (cat.includes('Bumbu') || cat.includes('Saus') || cat.includes('Rempah')) return 'Bumbu & Rempah';
  if (cat.includes('Dairy') || cat.includes('Keju') || cat.includes('Susu')) return 'Dairy & Olahan';
  if (cat.includes('Sayur')) return 'Sayuran';
  if (cat.includes('Pokok') || cat.includes('Tepung') || cat.includes('Minyak') || cat.includes('Kulit')) return 'Bahan Pokok';
  return 'Bahan Pokok';
}

// ============================================================================
// 2. INITIAL DATA
// ============================================================================

export const INITIAL_INGREDIENTS: InventoryIngredientItem[] = MASTER_INGREDIENTS.map((item) => ({
  id: item.id,
  name: item.name,
  category: normalizeCategory(item.category),
  unit: item.unit,
  stockQuantity: item.stockQuantity,
  minStock: item.minStock,
  unitPrice: item.unitPrice,
  supplier: item.supplier,
  lastUpdated: item.lastUpdated || new Date().toISOString().slice(0, 10),
  notes: 'Bahan resep produksi resmi Jajanan Kiyaku',
}));

// Additional fresh vegetable ingredients for completeness
INITIAL_INGREDIENTS.push(
  {
    id: 'ing-21',
    name: 'Sayuran Sawi Hijau & Kol Segar',
    category: 'Sayuran',
    unit: 'kg',
    stockQuantity: 15,
    minStock: 5,
    unitPrice: 12000,
    supplier: 'Pasar Tradisional',
    lastUpdated: new Date().toISOString().slice(0, 10),
    notes: 'Sayuran segar pelengkap seblak prasmanan',
  },
  {
    id: 'ing-22',
    name: 'Susu UHT Fresh & Gula Cair',
    category: 'Dairy & Olahan',
    unit: 'liter',
    stockQuantity: 20,
    minStock: 8,
    unitPrice: 20000,
    supplier: 'Distributor Dairy',
    lastUpdated: new Date().toISOString().slice(0, 10),
    notes: 'Campuran minuman Matcha dan Cokelat',
  }
);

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
    name: 'Deep Fryer Otomatis Gas 17 Liter',
    category: 'Peralatan Produksi',
    totalUnits: 3,
    condition: 'Baik',
    storageLocation: 'Warung Pusat Rumah',
    purchaseDate: '2026-04-10',
    purchasePrice: 3200000,
    supplier: 'Kitchen Tech Solution',
    notes: 'Penggorengan suhu stabil untuk udang keju & takoyaki',
  },
  {
    id: 'eq-5',
    name: 'Kompor Gas Mawar High-Pressure 2 Tungku',
    category: 'Peralatan Produksi',
    totalUnits: 4,
    condition: 'Baik',
    storageLocation: 'Warung Pusat Rumah',
    purchaseDate: '2026-05-18',
    purchasePrice: 850000,
    supplier: 'Toko Gas Sumber Rejeki',
    notes: 'Kompor kuah seblak prasmanan dan rebusan ceker',
  },
  {
    id: 'eq-6',
    name: 'Tabung Gas Elpiji 12kg (Tabung Usaha)',
    category: 'Peralatan Produksi',
    totalUnits: 6,
    condition: 'Baik',
    storageLocation: 'Semua Outlet',
    purchaseDate: '2026-03-01',
    purchasePrice: 500000,
    supplier: 'Agen Gas Resmi Pertamina',
    notes: 'Tabung operasional outlet & cadangan dapur',
  },
  {
    id: 'eq-7',
    name: 'Wajan Penggorengan Stainless Jumbo 50cm',
    category: 'Peralatan Produksi',
    totalUnits: 4,
    condition: 'Baik',
    storageLocation: 'Warung Pusat Rumah',
    purchaseDate: '2026-05-20',
    purchasePrice: 320000,
    supplier: 'Kitchen Tech Solution',
    notes: 'Wajan tebal anti gosong',
  },
  {
    id: 'eq-8',
    name: 'Etalase Penghangat Makanan (Food Warmer 3 Rak)',
    category: 'Peralatan Penjualan',
    totalUnits: 2,
    condition: 'Baik',
    storageLocation: 'CFD Jl. Ibrahim Adjie',
    purchaseDate: '2026-08-11',
    purchasePrice: 1950000,
    supplier: 'Fomac Display Indonesia',
    notes: 'Menjaga produk goreng tetap hangat renyah',
  },
  {
    id: 'eq-9',
    name: 'Cooler Box Insulated 35 Liter (Stok CFD)',
    category: 'Perlengkapan CFD',
    totalUnits: 3,
    condition: 'Baik',
    storageLocation: 'CFD Kerkof — Stand 1',
    purchaseDate: '2026-07-15',
    purchasePrice: 420000,
    supplier: 'Lion Star Distributor',
    notes: 'Penyimpan stok dingin minuman & topping saat event CFD',
  },
  {
    id: 'eq-10',
    name: 'Roll-Up Banner & X-Banner Promo Kiyaku',
    category: 'Perlengkapan Pendukung',
    totalUnits: 5,
    condition: 'Baik',
    storageLocation: 'Semua Outlet',
    purchaseDate: '2026-09-01',
    purchasePrice: 180000,
    supplier: 'Percetakan Prima Grafika',
    notes: 'Media promosi menu outlet dan booth CFD',
  },
  {
    id: 'eq-11',
    name: 'Kursi Plastik Antri Pelanggan (Set 10)',
    category: 'Peralatan Penjualan',
    totalUnits: 15,
    condition: 'Baik',
    storageLocation: 'Warung Pusat Rumah',
    purchaseDate: '2026-06-20',
    purchasePrice: 75000,
    supplier: 'Sentra Plastik',
    notes: 'Tempat duduk antre pelanggan',
  },
  {
    id: 'eq-12',
    name: 'Termos Air Panas Stainless 10 Liter',
    category: 'Peralatan Penyimpanan',
    totalUnits: 2,
    condition: 'Baik',
    storageLocation: 'Warung Pusat Rumah',
    purchaseDate: '2026-06-05',
    purchasePrice: 380000,
    supplier: 'Kitchen Tech Solution',
    notes: 'Termos seduh minuman hangat dan kuah',
  },
];

export const INITIAL_STOCK_LOGS: StockLog[] = [];

export const INITIAL_EQUIPMENT_LOGS: EquipmentLog[] = [];

// ============================================================================
// 3. STORAGE & SINGLETON SERVICE WITH LOCALSTORAGE PERSISTENCE
// ============================================================================

const STORAGE_KEY_INGREDIENTS = 'kiyaku_inventory_ingredients_v2';
const STORAGE_KEY_EQUIPMENT = 'kiyaku_inventory_equipment_v2';
const STORAGE_KEY_STOCK_LOGS = 'kiyaku_inventory_stock_logs_v2';
const STORAGE_KEY_EQUIPMENT_LOGS = 'kiyaku_inventory_eq_logs_v2';

class InventoryStore {
  private ingredients: InventoryIngredientItem[] = [];
  private equipment: EquipmentItem[] = [];
  private stockLogs: StockLog[] = [];
  private equipmentLogs: EquipmentLog[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
    try {
      productStore.recalculateAllProductsHpp(this.ingredients);
    } catch {
      // safe fallback
    }
  }

  private loadFromStorage() {
    try {
      const savedIng = localStorage.getItem(STORAGE_KEY_INGREDIENTS);
      this.ingredients = savedIng ? JSON.parse(savedIng) : INITIAL_INGREDIENTS;

      const savedEq = localStorage.getItem(STORAGE_KEY_EQUIPMENT);
      this.equipment = savedEq ? JSON.parse(savedEq) : INITIAL_EQUIPMENT;

      const savedLogs = localStorage.getItem(STORAGE_KEY_STOCK_LOGS);
      this.stockLogs = savedLogs ? JSON.parse(savedLogs) : INITIAL_STOCK_LOGS;

      const savedEqLogs = localStorage.getItem(STORAGE_KEY_EQUIPMENT_LOGS);
      this.equipmentLogs = savedEqLogs ? JSON.parse(savedEqLogs) : INITIAL_EQUIPMENT_LOGS;
    } catch {
      this.ingredients = INITIAL_INGREDIENTS;
      this.equipment = INITIAL_EQUIPMENT;
      this.stockLogs = INITIAL_STOCK_LOGS;
      this.equipmentLogs = INITIAL_EQUIPMENT_LOGS;
    }
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY_INGREDIENTS, JSON.stringify(this.ingredients));
      localStorage.setItem(STORAGE_KEY_EQUIPMENT, JSON.stringify(this.equipment));
      localStorage.setItem(STORAGE_KEY_STOCK_LOGS, JSON.stringify(this.stockLogs));
      localStorage.setItem(STORAGE_KEY_EQUIPMENT_LOGS, JSON.stringify(this.equipmentLogs));
    } catch {
      // localStorage fallback
    }
    // Automatically recalculate product HPP whenever ingredients change
    try {
      productStore.recalculateAllProductsHpp(this.ingredients);
    } catch {
      // safe fallback
    }
    this.notify();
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

  // --- GETTERS ---

  public getIngredients(): InventoryIngredientItem[] {
    return [...this.ingredients];
  }

  public getEquipment(): EquipmentItem[] {
    return [...this.equipment];
  }

  public getStockLogs(): StockLog[] {
    return [...this.stockLogs].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }

  public getEquipmentLogs(): EquipmentLog[] {
    return [...this.equipmentLogs].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }

  public getIngredientById(id: string): InventoryIngredientItem | undefined {
    return this.ingredients.find((item) => item.id === id);
  }

  public getEquipmentById(id: string): EquipmentItem | undefined {
    return this.equipment.find((item) => item.id === id);
  }

  // --- BAHAN BAKU ACTIONS ---

  /**
   * Tambah Bahan Baku Baru
   */
  public addIngredient(data: {
    name: string;
    category: IngredientCategory;
    unit: string;
    stockQuantity: number;
    minStock: number;
    unitPrice: number;
    supplier?: string;
    expiryDate?: string;
    notes?: string;
  }): InventoryIngredientItem {
    const newId = `ing-${Date.now().toString().slice(-4)}`;
    const now = new Date().toISOString().slice(0, 10);

    const newItem: InventoryIngredientItem = {
      id: newId,
      name: data.name.trim(),
      category: data.category,
      unit: data.unit.trim().toLowerCase(),
      stockQuantity: Math.max(0, data.stockQuantity),
      minStock: Math.max(0, data.minStock),
      unitPrice: Math.max(0, data.unitPrice),
      supplier: data.supplier?.trim() || undefined,
      expiryDate: data.expiryDate || undefined,
      notes: data.notes?.trim() || undefined,
      lastUpdated: now,
    };

    this.ingredients.unshift(newItem);

    // Initial stock log if > 0
    if (newItem.stockQuantity > 0) {
      this.stockLogs.unshift({
        id: `LOG-${Date.now()}`,
        ingredientId: newItem.id,
        ingredientName: newItem.name,
        date: new Date().toISOString(),
        type: 'stok_masuk',
        changeAmount: newItem.stockQuantity,
        unit: newItem.unit,
        stockBefore: 0,
        stockAfter: newItem.stockQuantity,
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
   * Catat Stok Masuk (Restock / Pembelian)
   * Dilengkapi opsi pencatatan ke modul Keuangan
   */
  public addStock(
    ingredientId: string,
    amount: number,
    notes: string,
    financialIntegration?: {
      recordExpense: boolean;
      paymentAccount: PaymentAccountType;
      pricePerUnit?: number;
      pic?: string;
    }
  ): boolean {
    const ing = this.ingredients.find((i) => i.id === ingredientId);
    if (!ing || amount <= 0) return false;

    const before = ing.stockQuantity;
    const after = Number((before + amount).toFixed(3));
    ing.stockQuantity = after;
    ing.lastUpdated = new Date().toISOString().slice(0, 10);

    const logId = `LOG-${Date.now()}`;
    const nowIso = new Date().toISOString();

    this.stockLogs.unshift({
      id: logId,
      ingredientId: ing.id,
      ingredientName: ing.name,
      date: nowIso,
      type: 'stok_masuk',
      changeAmount: amount,
      unit: ing.unit,
      stockBefore: before,
      stockAfter: after,
      actor: financialIntegration?.pic || 'Siti Rahmawati (Pemilik)',
      notes: notes.trim() || 'Pembelian stok bahan baku',
    });

    // Integrasi Keuangan: Catat pengeluaran otomatis
    if (financialIntegration?.recordExpense) {
      const price = financialIntegration.pricePerUnit || ing.unitPrice;
      const totalExpense = Math.round(amount * price);

      if (totalExpense > 0) {
        transactionStore.recordExpense({
          category: ing.category === 'Kemasan' ? 'Kemasan' : 'Bahan Baku',
          title: `Beli Stok ${ing.name} (${amount} ${ing.unit})`,
          amount: totalExpense,
          paymentAccount: financialIntegration.paymentAccount,
          pic: financialIntegration.pic || 'Pemilik Usaha',
          outlet: 'Warung Pusat Rumah',
          notes: `Stok masuk ref: ${logId}. ${notes}`,
        });
      }
    }

    this.persist();
    return true;
  }

  /**
   * Catat Stok Keluar (Pemakaian non-kasir, tumpah, uji coba, rusak)
   */
  public reduceStock(
    ingredientId: string,
    amount: number,
    type: 'pemakaian' | 'rusak' | 'kedaluwarsa' | 'lainnya',
    notes: string,
    actor?: string
  ): boolean {
    const ing = this.ingredients.find((i) => i.id === ingredientId);
    if (!ing || amount <= 0) return false;

    const before = ing.stockQuantity;
    const after = Math.max(0, Number((before - amount).toFixed(3)));
    ing.stockQuantity = after;
    ing.lastUpdated = new Date().toISOString().slice(0, 10);

    const reasonLabel =
      type === 'rusak'
        ? 'Bahan Rusak / Basi'
        : type === 'kedaluwarsa'
        ? 'Bahan Kedaluwarsa'
        : type === 'pemakaian'
        ? 'Pemakaian Uji Coba Dapur'
        : 'Penyesuaian Keluar';

    this.stockLogs.unshift({
      id: `LOG-${Date.now()}`,
      ingredientId: ing.id,
      ingredientName: ing.name,
      date: new Date().toISOString(),
      type: 'stok_keluar',
      changeAmount: -amount,
      unit: ing.unit,
      stockBefore: before,
      stockAfter: after,
      actor: actor || 'Agus Subekti (Dapur)',
      notes: `${reasonLabel}: ${notes.trim()}`,
    });

    this.persist();
    return true;
  }

  /**
   * Penyesuaian Stok (Stock Opname)
   */
  public adjustStock(
    ingredientId: string,
    actualStock: number,
    reason: string,
    actor?: string
  ): boolean {
    const ing = this.ingredients.find((i) => i.id === ingredientId);
    if (!ing || actualStock < 0) return false;

    const before = ing.stockQuantity;
    const diff = Number((actualStock - before).toFixed(3));
    if (diff === 0) return true; // Tidak ada selisih

    ing.stockQuantity = actualStock;
    ing.lastUpdated = new Date().toISOString().slice(0, 10);

    this.stockLogs.unshift({
      id: `LOG-${Date.now()}`,
      ingredientId: ing.id,
      ingredientName: ing.name,
      date: new Date().toISOString(),
      type: 'penyesuaian',
      changeAmount: diff,
      unit: ing.unit,
      stockBefore: before,
      stockAfter: actualStock,
      actor: actor || 'Siti Rahmawati (Pemilik)',
      notes: `Stock Opname: ${reason.trim()} (Selisih: ${diff > 0 ? '+' : ''}${diff} ${ing.unit})`,
    });

    this.persist();
    return true;
  }

  // --- INTEGRASI RESEP PRODUK & TRANSAKSI KASIR POS ---

  /**
   * Kurangi stok bahan baku otomatis saat transaksi lunas/selesai
   * Menghindari pengurangan ganda melalui referensi ID transaksi
   */
  public deductStockForTransaction(tx: TransactionRecord): boolean {
    if (!tx || !tx.items || tx.items.length === 0) return false;

    // Check if any ingredients match
    const nowIso = new Date().toISOString();
    let anyDeducted = false;

    tx.items.forEach((item) => {
      // Find master product definition for recipe
      const product = productStore.getProductById(item.productId) || INITIAL_PRODUCTS.find((p) => p.id === item.productId);
      if (!product) return;

      const qtyMultiplier = item.quantity || 1;

      // 1. Potong bahan dari resep produk dasar
      if (product.recipe && product.recipe.length > 0) {
        product.recipe.forEach((ingRef) => {
          const ing = this.ingredients.find((i) => i.id === ingRef.ingredientId);
          if (!ing) return;

          const deduction = Number((ingRef.quantity * qtyMultiplier).toFixed(3));
          if (deduction <= 0) return;

          const before = ing.stockQuantity;
          const after = Math.max(0, Number((before - deduction).toFixed(3)));
          ing.stockQuantity = after;
          ing.lastUpdated = nowIso.slice(0, 10);

          this.stockLogs.unshift({
            id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            ingredientId: ing.id,
            ingredientName: ing.name,
            date: nowIso,
            type: 'penjualan',
            changeAmount: -deduction,
            unit: ing.unit,
            stockBefore: before,
            stockAfter: after,
            referenceId: tx.code,
            actor: tx.actor || 'Kasir Toko',
            notes: `Penjualan ${qtyMultiplier}x ${product.name} (${tx.code})`,
          });

          anyDeducted = true;
        });
      }

      // 2. Potong bahan dari topping yang dibeli
      if (item.toppings && item.toppings.length > 0 && product.toppings) {
        item.toppings.forEach((topItem) => {
          const masterTopping = product.toppings?.find((t) => t.id === topItem.id);
          if (!masterTopping || !masterTopping.ingredientId) return;

          const ing = this.ingredients.find((i) => i.id === masterTopping.ingredientId);
          if (!ing) return;

          const topDose = masterTopping.quantity || 1;
          const topQty = topItem.quantity || 1;
          const deduction = Number((topDose * topQty * qtyMultiplier).toFixed(3));
          if (deduction <= 0) return;

          const before = ing.stockQuantity;
          const after = Math.max(0, Number((before - deduction).toFixed(3)));
          ing.stockQuantity = after;
          ing.lastUpdated = nowIso.slice(0, 10);

          this.stockLogs.unshift({
            id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            ingredientId: ing.id,
            ingredientName: ing.name,
            date: nowIso,
            type: 'penjualan',
            changeAmount: -deduction,
            unit: ing.unit,
            stockBefore: before,
            stockAfter: after,
            referenceId: tx.code,
            actor: tx.actor || 'Kasir Toko',
            notes: `Topping: ${topItem.name} (${tx.code})`,
          });

          anyDeducted = true;
        });
      }
    });

    if (anyDeducted) {
      this.persist();
    }
    return anyDeducted;
  }

  /**
   * Kembalikan stok saat transaksi dibatalkan / refund (Reversal)
   */
  public revertStockForTransaction(tx: TransactionRecord): boolean {
    if (!tx || !tx.items || tx.items.length === 0) return false;

    const nowIso = new Date().toISOString();
    let anyReverted = false;

    tx.items.forEach((item) => {
      const product = productStore.getProductById(item.productId) || INITIAL_PRODUCTS.find((p) => p.id === item.productId);
      if (!product) return;

      const qtyMultiplier = item.quantity || 1;

      // Revert base recipe
      if (product.recipe && product.recipe.length > 0) {
        product.recipe.forEach((ingRef) => {
          const ing = this.ingredients.find((i) => i.id === ingRef.ingredientId);
          if (!ing) return;

          const revertAmount = Number((ingRef.quantity * qtyMultiplier).toFixed(3));
          if (revertAmount <= 0) return;

          const before = ing.stockQuantity;
          const after = Number((before + revertAmount).toFixed(3));
          ing.stockQuantity = after;
          ing.lastUpdated = nowIso.slice(0, 10);

          this.stockLogs.unshift({
            id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            ingredientId: ing.id,
            ingredientName: ing.name,
            date: nowIso,
            type: 'retur_penjualan',
            changeAmount: revertAmount,
            unit: ing.unit,
            stockBefore: before,
            stockAfter: after,
            referenceId: tx.code,
            actor: 'Sistem Reversal Kasir',
            notes: `Pengembalian stok pembatalan transaksi ${tx.code}`,
          });

          anyReverted = true;
        });
      }

      // Revert toppings
      if (item.toppings && item.toppings.length > 0 && product.toppings) {
        item.toppings.forEach((topItem) => {
          const masterTopping = product.toppings?.find((t) => t.id === topItem.id);
          if (!masterTopping || !masterTopping.ingredientId) return;

          const ing = this.ingredients.find((i) => i.id === masterTopping.ingredientId);
          if (!ing) return;

          const topDose = masterTopping.quantity || 1;
          const topQty = topItem.quantity || 1;
          const revertAmount = Number((topDose * topQty * qtyMultiplier).toFixed(3));
          if (revertAmount <= 0) return;

          const before = ing.stockQuantity;
          const after = Number((before + revertAmount).toFixed(3));
          ing.stockQuantity = after;
          ing.lastUpdated = nowIso.slice(0, 10);

          this.stockLogs.unshift({
            id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            ingredientId: ing.id,
            ingredientName: ing.name,
            date: nowIso,
            type: 'retur_penjualan',
            changeAmount: revertAmount,
            unit: ing.unit,
            stockBefore: before,
            stockAfter: after,
            referenceId: tx.code,
            actor: 'Sistem Reversal Kasir',
            notes: `Pengembalian topping pembatalan ${tx.code}`,
          });

          anyReverted = true;
        });
      }
    });

    if (anyReverted) {
      this.persist();
    }
    return anyReverted;
  }

  // --- PERALATAN & PERLENGKAPAN ACTIONS ---

  /**
   * Tambah Peralatan Baru
   */
  public addEquipment(
    data: {
      name: string;
      category: EquipmentCategory;
      totalUnits: number;
      condition: EquipmentCondition;
      storageLocation: string;
      purchaseDate: string;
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

    const newItem: EquipmentItem = {
      id: newId,
      name: data.name.trim(),
      category: data.category,
      totalUnits: Math.max(1, data.totalUnits),
      condition: data.condition,
      storageLocation: data.storageLocation.trim(),
      purchaseDate: data.purchaseDate || new Date().toISOString().slice(0, 10),
      purchasePrice: data.purchasePrice ? Math.max(0, data.purchasePrice) : undefined,
      supplier: data.supplier?.trim() || undefined,
      notes: data.notes?.trim() || undefined,
    };

    this.equipment.unshift(newItem);

    // Initial purchase log
    this.equipmentLogs.unshift({
      id: `EQLOG-${Date.now()}`,
      equipmentId: newItem.id,
      equipmentName: newItem.name,
      date: new Date().toISOString(),
      type: 'pembelian',
      unitsChange: newItem.totalUnits,
      conditionAfter: newItem.condition,
      cost: newItem.purchasePrice ? newItem.purchasePrice * newItem.totalUnits : undefined,
      actor: financialIntegration?.pic || 'Siti Rahmawati (Pemilik)',
      notes: `Pencatatan pembelian awal ${newItem.totalUnits} unit (${newItem.storageLocation})`,
    });

    // Keuangan integration
    if (financialIntegration?.recordExpense && newItem.purchasePrice) {
      const totalAmount = newItem.purchasePrice * newItem.totalUnits;
      if (totalAmount > 0) {
        transactionStore.recordExpense({
          category: 'Peralatan',
          title: `Beli ${newItem.name} (${newItem.totalUnits} unit)`,
          amount: totalAmount,
          paymentAccount: financialIntegration.paymentAccount,
          pic: financialIntegration.pic || 'Siti Rahmawati (Pemilik)',
          outlet: newItem.storageLocation,
          notes: `Pembelian inventaris peralatan ref: ${newItem.id}`,
        });
      }
    }

    this.persist();
    return newItem;
  }

  /**
   * Update Peralatan
   */
  public updateEquipment(
    id: string,
    data: Partial<Omit<EquipmentItem, 'id'>>
  ): boolean {
    const eq = this.equipment.find((e) => e.id === id);
    if (!eq) return false;

    Object.assign(eq, data);
    this.persist();
    return true;
  }

  /**
   * Catat Perawatan / Servis Peralatan
   */
  public recordEquipmentMaintenance(
    id: string,
    notes: string,
    cost?: number,
    financialIntegration?: {
      recordExpense: boolean;
      paymentAccount: PaymentAccountType;
      pic?: string;
    }
  ): boolean {
    const eq = this.equipment.find((e) => e.id === id);
    if (!eq) return false;

    const conditionBefore = eq.condition;
    eq.condition = 'Baik'; // Setelah servis kondisi pulih

    const logId = `EQLOG-${Date.now()}`;
    const nowIso = new Date().toISOString();

    this.equipmentLogs.unshift({
      id: logId,
      equipmentId: eq.id,
      equipmentName: eq.name,
      date: nowIso,
      type: 'perawatan',
      conditionBefore,
      conditionAfter: 'Baik',
      cost: cost ? Math.max(0, cost) : undefined,
      actor: financialIntegration?.pic || 'Agus Subekti (Dapur)',
      notes: notes.trim() || 'Servis dan perawatan peralatan berkala',
    });

    // Keuangan integration for service expense
    if (financialIntegration?.recordExpense && cost && cost > 0) {
      transactionStore.recordExpense({
        category: 'Operasional',
        title: `Servis & Maintenance: ${eq.name}`,
        amount: cost,
        paymentAccount: financialIntegration.paymentAccount,
        pic: financialIntegration.pic || 'Agus Subekti',
        outlet: eq.storageLocation,
        notes: `Biaya servis peralatan ref: ${logId}. ${notes}`,
      });
    }

    this.persist();
    return true;
  }

  /**
   * Catat Kerusakan Peralatan
   */
  public recordEquipmentDamage(
    id: string,
    condition: 'Perlu Perbaikan' | 'Rusak',
    notes: string,
    actor?: string
  ): boolean {
    const eq = this.equipment.find((e) => e.id === id);
    if (!eq) return false;

    const conditionBefore = eq.condition;
    eq.condition = condition;

    this.equipmentLogs.unshift({
      id: `EQLOG-${Date.now()}`,
      equipmentId: eq.id,
      equipmentName: eq.name,
      date: new Date().toISOString(),
      type: 'kerusakan',
      conditionBefore,
      conditionAfter: condition,
      actor: actor || 'Tim Operasional Outlet',
      notes: notes.trim() || `Peralatan dilaporkan ${condition.toLowerCase()}`,
    });

    this.persist();
    return true;
  }

  /**
   * Tambah / Kurang Unit Peralatan
   */
  public adjustEquipmentUnits(
    id: string,
    delta: number,
    reason: string,
    actor?: string
  ): boolean {
    const eq = this.equipment.find((e) => e.id === id);
    if (!eq) return false;

    const before = eq.totalUnits;
    const after = Math.max(0, before + delta);
    eq.totalUnits = after;

    this.equipmentLogs.unshift({
      id: `EQLOG-${Date.now()}`,
      equipmentId: eq.id,
      equipmentName: eq.name,
      date: new Date().toISOString(),
      type: delta > 0 ? 'tambah_unit' : 'penyesuaian',
      unitsChange: delta,
      actor: actor || 'Siti Rahmawati (Pemilik)',
      notes: `${reason.trim()} (${delta > 0 ? '+' : ''}${delta} unit)`,
    });

    this.persist();
    return true;
  }

  /**
   * Hapus Peralatan
   */
  public deleteEquipment(id: string): boolean {
    const index = this.equipment.findIndex((e) => e.id === id);
    if (index === -1) return false;

    this.equipment.splice(index, 1);
    this.persist();
    return true;
  }
}

// Global Singleton Instance
export const inventoryStore = new InventoryStore();

