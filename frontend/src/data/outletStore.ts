import { TransactionRecord } from './transactionStore';

export type OutletType =
  | 'Outlet Tetap'
  | 'Stand CFD'
  | 'Outlet Cabang'
  | 'Outlet Sementara'
  | 'Gerai Tetap'
  | 'Gerai Cabang'
  | 'Gerai Sementara'
  | 'Lainnya';

export type OutletStatus = 'Aktif' | 'Nonaktif';

export interface OutletItem {
  id: string;
  name: string;
  type: OutletType;
  address: string;
  city: string;
  managerName: string;
  managerPhone?: string;
  description?: string;
  status: OutletStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface OutletPerformanceStats {
  totalTransactions: number;
  totalSales: number;
  completedOrdersCount: number;
  recentTransactions: TransactionRecord[];
}

const STORAGE_KEY = 'kiyaku_outlets_v2';
const ACTIVE_OUTLET_STORAGE_KEY = 'kiyaku_active_outlet_id_v2';

// Helper: Normalize and compare outlet name safely without leaking between Stand 1 and Stand 2
export function isOutletMatch(
  recordOutlet: string | undefined,
  selectedOutletIdOrName: string | undefined
): boolean {
  if (
    !selectedOutletIdOrName ||
    selectedOutletIdOrName === 'all' ||
    selectedOutletIdOrName === 'semua' ||
    selectedOutletIdOrName === 'Semua Outlet' ||
    selectedOutletIdOrName === 'Semua'
  ) {
    return true;
  }
  if (!recordOutlet) return false;

  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[—–-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const normRecord = normalize(recordOutlet);
  const normSelected = normalize(selectedOutletIdOrName);

  if (normRecord === normSelected) return true;

  // Specific match for known outlet IDs or substrings
  if (
    (normSelected === 'warung pusat' || normSelected === 'warung_pusat' || normSelected.includes('warung') || normSelected.includes('pusat')) &&
    (normRecord.includes('warung') || normRecord.includes('pusat'))
  ) {
    return true;
  }
  if (
    (normSelected === 'cfd_kerkof_1' || (normSelected.includes('kerkof') && normSelected.includes('1'))) &&
    (normRecord.includes('kerkof') && normRecord.includes('1'))
  ) {
    return true;
  }
  if (
    (normSelected === 'cfd_kerkof_2' || (normSelected.includes('kerkof') && normSelected.includes('2'))) &&
    (normRecord.includes('kerkof') && normRecord.includes('2'))
  ) {
    return true;
  }
  if (
    (normSelected === 'cfd_ibrahim_adjie' || normSelected.includes('ibrahim') || normSelected.includes('adjie')) &&
    (normRecord.includes('ibrahim') || normRecord.includes('adjie'))
  ) {
    return true;
  }

  return normRecord.includes(normSelected) || normSelected.includes(normRecord);
}

export const INITIAL_OUTLETS: OutletItem[] = [
  {
    id: 'warung_pusat',
    name: 'Warung Pusat Rumah',
    type: 'Outlet Tetap',
    address: '-',
    city: '-',
    managerName: '-',
    managerPhone: '-',
    description: 'Pusat operasional utama, dapur produksi, dan penjualan utama Jajanan Kiyaku.',
    status: 'Aktif',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'cfd_kerkof_1',
    name: 'CFD Kerkof — Stand 1',
    type: 'Stand CFD',
    address: '-',
    city: 'CFD Kerkof',
    managerName: '-',
    managerPhone: '-',
    description: 'Stand Car Free Day Kerkof (Stand 1).',
    status: 'Aktif',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'cfd_kerkof_2',
    name: 'CFD Kerkof — Stand 2',
    type: 'Stand CFD',
    address: '-',
    city: 'CFD Kerkof',
    managerName: '-',
    managerPhone: '-',
    description: 'Stand Car Free Day Kerkof (Stand 2).',
    status: 'Aktif',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'cfd_ibrahim_adjie',
    name: 'CFD Jl. Ibrahim Adjie',
    type: 'Stand CFD',
    address: '-',
    city: 'Jl. Ibrahim Adjie',
    managerName: '-',
    managerPhone: '-',
    description: 'Stand Car Free Day di kawasan Jl. Ibrahim Adjie.',
    status: 'Aktif',
    createdAt: new Date().toISOString(),
  },
];

class OutletStore {
  private outlets: OutletItem[] = [];
  private activeOutletId: string = 'all';
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.outlets = parsed;
        } else {
          this.outlets = [...INITIAL_OUTLETS];
        }
      } else {
        this.outlets = [...INITIAL_OUTLETS];
      }

      // Load active outlet ID
      const savedActive = localStorage.getItem(ACTIVE_OUTLET_STORAGE_KEY);
      if (savedActive) {
        this.activeOutletId = savedActive;
      } else {
        this.activeOutletId = 'all';
      }
    } catch (e) {
      console.warn('Failed to parse stored outlets, using initial defaults:', e);
      this.outlets = [...INITIAL_OUTLETS];
      this.activeOutletId = 'all';
    }
    this.saveToStorage();
  }

  private saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.outlets));
      localStorage.setItem(ACTIVE_OUTLET_STORAGE_KEY, this.activeOutletId);
    } catch (e) {
      console.error('Failed to save outlets to localStorage:', e);
    }
    this.notify();
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public getAll(): OutletItem[] {
    return [...this.outlets];
  }

  public getActive(): OutletItem[] {
    return this.outlets.filter((o) => o.status === 'Aktif');
  }

  public getById(id: string): OutletItem | undefined {
    return this.outlets.find((o) => o.id === id);
  }

  public getByName(name: string): OutletItem | undefined {
    const norm = name.trim().toLowerCase();
    return this.outlets.find((o) => o.name.trim().toLowerCase() === norm);
  }

  // --- GLOBAL ACTIVE OUTLET MANAGEMENT ---
  public getActiveOutletId(): string {
    return this.activeOutletId;
  }

  public setActiveOutletId(idOrName: string): void {
    if (
      !idOrName ||
      idOrName === 'all' ||
      idOrName === 'semua' ||
      idOrName === 'Semua Outlet' ||
      idOrName === 'Semua'
    ) {
      this.activeOutletId = 'all';
    } else {
      const foundById = this.outlets.find((o) => o.id === idOrName);
      if (foundById) {
        this.activeOutletId = foundById.id;
      } else {
        const foundByName = this.getByName(idOrName);
        if (foundByName) {
          this.activeOutletId = foundByName.id;
        } else {
          // If matching by partial keyword or custom name
          const matched = this.outlets.find((o) => isOutletMatch(o.name, idOrName));
          this.activeOutletId = matched ? matched.id : idOrName;
        }
      }
    }

    try {
      localStorage.setItem(ACTIVE_OUTLET_STORAGE_KEY, this.activeOutletId);
    } catch (e) {
      console.error('Failed to save active outlet to localStorage:', e);
    }
    this.notify();
  }

  public getSelectedOutlet(): OutletItem | null {
    if (this.activeOutletId === 'all') return null;
    return this.getById(this.activeOutletId) || null;
  }

  public getSelectedOutletName(): string {
    if (this.activeOutletId === 'all') return 'Semua Outlet';
    const found = this.getSelectedOutlet();
    return found ? found.name : 'Semua Outlet';
  }

  public isOutletMatch(recordOutlet: string | undefined): boolean {
    if (this.activeOutletId === 'all') return true;
    return isOutletMatch(recordOutlet, this.getSelectedOutletName());
  }

  public getOutletDropdownOptions(): { value: string; label: string }[] {
    return [
      { value: 'all', label: 'Semua Outlet' },
      ...this.getActive().map((o) => ({ value: o.id, label: o.name })),
    ];
  }

  public add(data: Omit<OutletItem, 'id' | 'createdAt'>): OutletItem {
    const slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const id = `${slug || 'gerai'}-${Date.now().toString().slice(-4)}`;

    const newOutlet: OutletItem = {
      ...data,
      id,
      createdAt: new Date().toISOString(),
    };

    this.outlets = [newOutlet, ...this.outlets];
    this.saveToStorage();
    return newOutlet;
  }

  public update(id: string, data: Partial<Omit<OutletItem, 'id' | 'createdAt'>>): OutletItem | null {
    const idx = this.outlets.findIndex((o) => o.id === id);
    if (idx === -1) return null;

    const updated: OutletItem = {
      ...this.outlets[idx],
      ...data,
      updatedAt: new Date().toISOString(),
    };

    this.outlets = [
      ...this.outlets.slice(0, idx),
      updated,
      ...this.outlets.slice(idx + 1),
    ];
    this.saveToStorage();
    return updated;
  }

  public toggleStatus(id: string): OutletItem | null {
    const target = this.getById(id);
    if (!target) return null;
    const newStatus: OutletStatus = target.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    return this.update(id, { status: newStatus });
  }

  public getStats(outlet: OutletItem, transactions: TransactionRecord[]): OutletPerformanceStats {
    // Matching transactions by exact name, ID, or partial normalized name
    const outletNameLower = outlet.name.toLowerCase();
    const matched = transactions.filter((t) => {
      if (!t.outlet) return false;
      const tLower = t.outlet.toLowerCase();
      return (
        tLower === outletNameLower ||
        tLower.includes(outletNameLower) ||
        outletNameLower.includes(tLower) ||
        (outlet.id === 'warung_pusat' && (tLower.includes('warung') || tLower.includes('pusat'))) ||
        (outlet.id === 'cfd_kerkof_1' && tLower.includes('kerkof') && tLower.includes('1')) ||
        (outlet.id === 'cfd_kerkof_2' && tLower.includes('kerkof') && tLower.includes('2')) ||
        (outlet.id === 'cfd_ibrahim_adjie' && (tLower.includes('ibrahim') || tLower.includes('adjie')))
      );
    });

    const completed = matched.filter((t) => t.status === 'lunas' || t.status === 'selesai');
    const totalSales = completed.reduce((sum, t) => sum + (t.totalAmount || 0), 0);

    return {
      totalTransactions: matched.length,
      totalSales,
      completedOrdersCount: completed.length,
      recentTransactions: matched.slice(0, 5),
    };
  }

  public resetToDefaults() {
    this.outlets = [...INITIAL_OUTLETS];
    this.saveToStorage();
  }
}

export const outletStore = new OutletStore();

