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
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to parse stored outlets, using initial defaults:', e);
    }
    this.outlets = [...INITIAL_OUTLETS];
    this.saveToStorage();
  }

  private saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.outlets));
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

