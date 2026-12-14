import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  outletStore,
  OutletItem,
  OutletPerformanceStats,
  OutletDeleteResult,
  OutletUsageInfo,
} from '../data/outletStore';
import { useTransactionStore } from './useTransactionStore';

export function useOutletStore() {
  const [outlets, setOutlets] = useState<OutletItem[]>(() => outletStore.getAll());
  const [activeOutletId, setActiveOutletIdState] = useState<string>(() =>
    outletStore.getActiveOutletId()
  );
  const { transactions } = useTransactionStore();

  useEffect(() => {
    const unsubscribe = outletStore.subscribe(() => {
      setOutlets(outletStore.getAll());
      setActiveOutletIdState(outletStore.getActiveOutletId());
    });
    return unsubscribe;
  }, []);

  const activeOutlets = useMemo(() => {
    return outlets.filter((o) => o.status === 'Aktif');
  }, [outlets]);

  const selectedOutlet = useMemo(() => {
    return outletStore.getSelectedOutlet();
  }, [outlets, activeOutletId]);

  const activeOutletName = useMemo(() => {
    return outletStore.getSelectedOutletName();
  }, [outlets, activeOutletId]);

  const isAllOutlets = activeOutletId === 'all';

  const setActiveOutlet = useCallback((idOrName: string) => {
    outletStore.setActiveOutletId(idOrName);
  }, []);

  const matchOutlet = useCallback(
    (recordOutlet: string | undefined) => {
      return outletStore.isOutletMatch(recordOutlet);
    },
    [activeOutletId, outlets]
  );

  const outletOptions = useMemo(() => {
    return [
      { value: 'all', label: 'Semua Outlet' },
      ...activeOutlets.map((o) => ({ value: o.id, label: o.name })),
    ];
  }, [activeOutlets]);

  const addOutlet = useCallback((data: Omit<OutletItem, 'id' | 'createdAt'>) => {
    return outletStore.add(data);
  }, []);

  const addOutletAsync = useCallback((data: Omit<OutletItem, 'id' | 'createdAt'>) => {
    return outletStore.addAsync(data);
  }, []);

  const updateOutlet = useCallback(
    (id: string, data: Partial<Omit<OutletItem, 'id' | 'createdAt'>>) => {
      return outletStore.update(id, data);
    },
    []
  );

  const updateOutletAsync = useCallback(
    (id: string, data: Partial<Omit<OutletItem, 'id' | 'createdAt'>>) => {
      return outletStore.updateAsync(id, data);
    },
    []
  );

  const toggleOutletStatus = useCallback((id: string) => {
    return outletStore.toggleStatus(id);
  }, []);

  const toggleOutletStatusAsync = useCallback((id: string, forceStatus?: 'Aktif' | 'Nonaktif') => {
    return outletStore.toggleStatusAsync(id, forceStatus);
  }, []);

  const getOutletUsageInfo = useCallback((id: string): OutletUsageInfo => {
    return outletStore.getOutletUsageInfo(id);
  }, []);

  const deleteOutlet = useCallback((id: string): OutletDeleteResult => {
    return outletStore.deleteOutlet(id);
  }, []);

  const deleteOutletAsync = useCallback((id: string): Promise<OutletDeleteResult> => {
    return outletStore.deleteOutletAsync(id);
  }, []);

  const getStats = useCallback(
    (outlet: OutletItem): OutletPerformanceStats => {
      return outletStore.getStats(outlet, transactions);
    },
    [transactions]
  );

  return {
    outlets,
    activeOutlets,
    activeOutletId,
    selectedOutlet,
    activeOutletName,
    isAllOutlets,
    setActiveOutlet,
    isOutletMatch: matchOutlet,
    outletOptions,
    addOutlet,
    addOutletAsync,
    updateOutlet,
    updateOutletAsync,
    toggleOutletStatus,
    toggleOutletStatusAsync,
    getOutletUsageInfo,
    deleteOutlet,
    deleteOutletAsync,
    getStats,
  };
}

