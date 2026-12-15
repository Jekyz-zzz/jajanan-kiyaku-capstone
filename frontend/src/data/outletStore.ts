import { outletsApi } from '../services/api';
import { TransactionRecord, transactionStore } from './transactionStore';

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

export interface OutletUsageInfo {
  isUsed: boolean;
  transactionCount: number;
  expenseCount: number;
}

export interface OutletDeleteResult {
  ok: boolean;
  blockedByRelation?: boolean;
  transactionCount?: number;
  expenseCount?: number;
  error?: string;
}

export interface OutletPerformanceStats {
  totalTransactions: number;
  totalSales: number;
  completedOrdersCount: number;
  recentTransactions: TransactionRecord[];
}

const STORAGE_KEY = 'kiyaku_outlets_v2';
const ACTIVE_OUTLET_STORAGE_KEY = 'kiyaku_active_outlet_id_v2';

const DEFAULT_OUTLET_ALIAS_GROUPS: ReadonlyArray<ReadonlySet<string>> = [
  new Set([
    'warung_pusat',
    'warung pusat',
    'warung pusat rumah',
  ]),
  new Set([
    'cfd_kerkof_1',
    'cfd kerkof stand 1',
    'cfd kerkof 1',
    'kerkof stand 1',
    'stand 1',
  ]),
  new Set([
    'cfd_kerkof_2',
    'cfd kerkof stand 2',
    'cfd kerkof 2',
    'kerkof stand 2',
    'stand 2',
  ]),
  new Set([
    'cfd_ibrahim_adjie',
    'cfd jl. ibrahim adjie',
    'cfd jl ibrahim adjie',
    'cfd ibrahim adjie',
    'jl. ibrahim adjie',
    'jl ibrahim adjie',
    'ibrahim adjie',
  ]),
];

// Helper: Normalize and compare outlet name safely without substring leakage across custom outlets
export function isOutletMatch(
  recordOutlet: string | undefined,
  selectedOutletIdOrName: string | undefined
): boolean {
  if (!selectedOutletIdOrName) return true;

  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[—–-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const normSelected = normalize(selectedOutletIdOrName);
  if (
    !normSelected ||
    normSelected === 'all' ||
    normSelected === 'semua' ||
    normSelected === 'semua outlet' ||
    normSelected === 'semua gerai' ||
    normSelected.startsWith('semua outlet') ||
    normSelected.startsWith('semua gerai')
  ) {
    return true;
  }
  if (!recordOutlet) return false;

  const normRecord = normalize(recordOutlet);
  if (normRecord === normSelected) return true;

  // Match only exact known default outlet aliases (never substring-match custom outlets)
  for (const aliasGroup of DEFAULT_OUTLET_ALIAS_GROUPS) {
    if (aliasGroup.has(normSelected) || aliasGroup.has(normRecord)) {
      return aliasGroup.has(normSelected) && aliasGroup.has(normRecord);
    }
  }

  return false;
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
    this.outlets = [];
    try {
      const savedActive = localStorage.getItem(ACTIVE_OUTLET_STORAGE_KEY);
      this.activeOutletId = savedActive || 'all';
    } catch {
      this.activeOutletId = 'all';
    }
  }

  private saveToStorage() {
    try {
      localStorage.setItem(ACTIVE_OUTLET_STORAGE_KEY, this.activeOutletId);
    } catch (e) {
      console.error('Failed to save active outlet to localStorage:', e);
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

  public getOutletUsageInfo(id: string): OutletUsageInfo {
    const target = this.getById(id);
    if (!target) {
      return { isUsed: false, transactionCount: 0, expenseCount: 0 };
    }

    const matchOutletRecord = (outletLabel?: string): boolean => {
      if (!outletLabel) return false;
      const tLower = outletLabel.toLowerCase();
      const nameLower = target.name.toLowerCase();
      return (
        tLower === nameLower ||
        tLower.includes(nameLower) ||
        nameLower.includes(tLower) ||
        (target.id === 'warung_pusat' && (tLower.includes('warung') || tLower.includes('pusat'))) ||
        (target.id === 'cfd_kerkof_1' && tLower.includes('kerkof') && tLower.includes('1')) ||
        (target.id === 'cfd_kerkof_2' && tLower.includes('kerkof') && tLower.includes('2')) ||
        (target.id === 'cfd_ibrahim_adjie' && (tLower.includes('ibrahim') || tLower.includes('adjie')))
      );
    };

    const txCount = transactionStore
      .getTransactions()
      .filter((t) => matchOutletRecord(t.outlet)).length;
    const expCount = transactionStore
      .getExpenses()
      .filter((e) => matchOutletRecord(e.outlet)).length;

    return {
      isUsed: txCount > 0 || expCount > 0,
      transactionCount: txCount,
      expenseCount: expCount,
    };
  }

  public deleteOutlet(id: string): OutletDeleteResult {
    const idx = this.outlets.findIndex((o) => o.id === id);
    if (idx === -1) {
      return { ok: false, error: 'Gerai tidak ditemukan.' };
    }

    const target = this.outlets[idx];
    const usage = this.getOutletUsageInfo(id);
    if (usage.isUsed) {
      return {
        ok: false,
        blockedByRelation: true,
        transactionCount: usage.transactionCount,
        expenseCount: usage.expenseCount,
        error: `Gerai masih memiliki ${usage.transactionCount} transaksi dan ${usage.expenseCount} catatan pengeluaran.`,
      };
    }

    if (target.status === 'Aktif' && this.getActive().length <= 1) {
      return {
        ok: false,
        error: 'Minimal harus terdapat satu gerai aktif.',
      };
    }

    this.outlets = [
      ...this.outlets.slice(0, idx),
      ...this.outlets.slice(idx + 1),
    ];

    if (this.activeOutletId === id) {
      this.activeOutletId = 'all';
      try {
        localStorage.setItem(ACTIVE_OUTLET_STORAGE_KEY, 'all');
      } catch {
        // ignore storage error
      }
    }

    this.saveToStorage();
    return { ok: true };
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

  public async syncFromBackend(): Promise<OutletItem[]> {
    const outlets = await outletsApi.list();
    if (Array.isArray(outlets)) {
      this.outlets = outlets.map((o: any) => ({
        id: String(o.id),
        name: String(o.name),
        type: o.outletType === 'CENTRAL' ? 'Outlet Tetap' : 'Outlet Cabang',
        address: o.address ?? '-',
        city: o.code ?? 'Garut',
        managerName: o.adminOutletName ?? '-',
        managerPhone: undefined,
        description: `Kode gerai: ${o.code ?? o.id}`,
        status: o.isActive ? 'Aktif' : 'Nonaktif',
        createdAt: o.createdAt ?? new Date().toISOString(),
        updatedAt: o.updatedAt,
      }));
      this.saveToStorage();
    }
    return [...this.outlets];
  }

  public async addAsync(data: Omit<OutletItem, 'id' | 'createdAt'>): Promise<OutletItem> {
    const outletType = data.type === 'Outlet Tetap' || data.type === 'Gerai Tetap' ? 'CENTRAL' : 'BRANCH';
    const created = await outletsApi.create({
      name: data.name,
      outletType,
      address: data.address && data.address !== '-' ? data.address : null,
      isActive: data.status === 'Aktif',
    });
    await this.syncFromBackend();
    return this.getById(String(created.id)) ?? {
      ...data,
      id: String(created.id),
      createdAt: new Date().toISOString(),
    };
  }

  public async updateAsync(
    id: string,
    data: Partial<Omit<OutletItem, 'id' | 'createdAt'>>
  ): Promise<OutletItem | null> {
    const payload: Record<string, any> = {};
    if (data.name !== undefined) payload.name = data.name;
    if (data.type !== undefined) {
      payload.outletType = data.type === 'Outlet Tetap' || data.type === 'Gerai Tetap' ? 'CENTRAL' : 'BRANCH';
    }
    if (data.address !== undefined) {
      payload.address = data.address && data.address !== '-' ? data.address : null;
    }
    if (data.status !== undefined) {
      payload.isActive = data.status === 'Aktif';
    }
    const updated = await outletsApi.update(id, payload);
    await this.syncFromBackend();
    return this.getById(String(updated.id)) ?? null;
  }

  public async toggleStatusAsync(id: string, forceStatus?: OutletStatus): Promise<OutletItem | null> {
    const target = this.getById(id);
    if (!target) return null;
    const nextIsActive = forceStatus ? forceStatus === 'Aktif' : target.status !== 'Aktif';
    const updated = await outletsApi.updateStatus(id, nextIsActive);
    await this.syncFromBackend();
    return this.getById(String(updated.id)) ?? null;
  }

  public async deleteOutletAsync(id: string): Promise<OutletDeleteResult> {
    try {
      await outletsApi.remove(id);
      if (this.activeOutletId === id) {
        this.activeOutletId = 'all';
      }
      await this.syncFromBackend();
      return { ok: true };
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || err?.message || 'Gagal menghapus outlet.';
      const status = err?.response?.status;
      return {
        ok: false,
        blockedByRelation: status === 409,
        error: msg,
      };
    }
  }
}

export const outletStore = new OutletStore();

