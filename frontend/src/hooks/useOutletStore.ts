import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  outletStore,
  OutletItem,
  OutletPerformanceStats,
} from '../data/outletStore';
import { useTransactionStore } from './useTransactionStore';

export function useOutletStore() {
  const [outlets, setOutlets] = useState<OutletItem[]>(() => outletStore.getAll());
  const { transactions } = useTransactionStore();

  useEffect(() => {
    const unsubscribe = outletStore.subscribe(() => {
      setOutlets(outletStore.getAll());
    });
    return unsubscribe;
  }, []);

  const activeOutlets = useMemo(() => {
    return outlets.filter((o) => o.status === 'Aktif');
  }, [outlets]);

  const addOutlet = useCallback((data: Omit<OutletItem, 'id' | 'createdAt'>) => {
    return outletStore.add(data);
  }, []);

  const updateOutlet = useCallback(
    (id: string, data: Partial<Omit<OutletItem, 'id' | 'createdAt'>>) => {
      return outletStore.update(id, data);
    },
    []
  );

  const toggleOutletStatus = useCallback((id: string) => {
    return outletStore.toggleStatus(id);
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
    addOutlet,
    updateOutlet,
    toggleOutletStatus,
    getStats,
  };
}

