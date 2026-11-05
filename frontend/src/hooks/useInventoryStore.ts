import { useState, useEffect, useMemo } from 'react';
import {
  inventoryStore,
  InventoryIngredientItem,
  ProcessedIngredientItem,
  ProcessingLog,
  UnifiedIngredientItem,
  EquipmentItem,
  StockLog,
  EquipmentLog,
  IngredientCategory,
  EquipmentCategory,
  EquipmentCondition,
  StockStatus,
  getStockStatus,
} from '../data/inventoryStore';
import { PaymentAccountType } from '../data/transactionStore';

export function useInventoryStore(selectedOutletFilter?: string) {
  const [ingredients, setIngredients] = useState<InventoryIngredientItem[]>(() =>
    inventoryStore.getIngredients(selectedOutletFilter)
  );
  const [processedIngredients, setProcessedIngredients] = useState<ProcessedIngredientItem[]>(() =>
    inventoryStore.getProcessedIngredients(selectedOutletFilter)
  );
  const [stockLogs, setStockLogs] = useState<StockLog[]>(() =>
    inventoryStore.getStockLogs(selectedOutletFilter)
  );
  const [processingLogs, setProcessingLogs] = useState<ProcessingLog[]>(() =>
    inventoryStore.getProcessingLogs(selectedOutletFilter)
  );
  const [equipment, setEquipment] = useState<EquipmentItem[]>(() =>
    inventoryStore.getEquipment()
  );
  const [equipmentLogs, setEquipmentLogs] = useState<EquipmentLog[]>(() =>
    inventoryStore.getEquipmentLogs()
  );

  useEffect(() => {
    const unsubscribe = inventoryStore.subscribe(() => {
      setIngredients(inventoryStore.getIngredients(selectedOutletFilter));
      setProcessedIngredients(inventoryStore.getProcessedIngredients(selectedOutletFilter));
      setStockLogs(inventoryStore.getStockLogs(selectedOutletFilter));
      setProcessingLogs(inventoryStore.getProcessingLogs(selectedOutletFilter));
      setEquipment(inventoryStore.getEquipment());
      setEquipmentLogs(inventoryStore.getEquipmentLogs());
    });
    return unsubscribe;
  }, [selectedOutletFilter]);

  // Unified items (Bahan Baku + Bahan Olahan)
  const unifiedIngredients: UnifiedIngredientItem[] = useMemo(() => {
    return inventoryStore.getAllUnifiedIngredients(selectedOutletFilter);
  }, [ingredients, processedIngredients, selectedOutletFilter]);

  // --- COMPUTED METRICS ---
  const totalIngredientsCount = ingredients.length;
  const totalProcessedCount = processedIngredients.length;
  const totalStockSum = ingredients.reduce((sum, item) => sum + item.stockQuantity, 0);

  // Critical items (Bahan Baku & Bahan Olahan)
  const rawCritical = ingredients.filter(
    (item) => item.stockQuantity <= item.minStock
  );
  const processedCritical = processedIngredients.filter(
    (item) => item.stockQuantity <= item.minStock
  );
  const criticalIngredients = [...rawCritical];
  const criticalCount = rawCritical.length + processedCritical.length;

  // Nilai Persediaan Total = Bahan Baku + Bahan Olahan (Dihitung akurat!)
  const rawInventoryValue = ingredients.reduce(
    (sum, item) => sum + item.stockQuantity * item.unitPrice,
    0
  );
  const processedInventoryValue = processedIngredients.reduce(
    (sum, item) => sum + item.stockQuantity * item.costPerUnit,
    0
  );
  const totalInventoryValue = rawInventoryValue + processedInventoryValue;

  // --- PERALATAN COMPUTED METRICS ---
  const totalEquipmentTypes = equipment.length;
  const totalEquipmentUnits = equipment.reduce((sum, eq) => sum + eq.totalUnits, 0);

  const goodConditionUnits = equipment
    .filter((eq) => eq.condition === 'Baik')
    .reduce((sum, eq) => sum + eq.totalUnits, 0);

  const maintenanceUnits = equipment
    .filter((eq) => eq.condition === 'Perlu Perbaikan')
    .reduce((sum, eq) => sum + eq.totalUnits, 0);

  const damagedUnits = equipment
    .filter((eq) => eq.condition === 'Rusak')
    .reduce((sum, eq) => sum + eq.totalUnits, 0);

  const totalEquipmentAssetValue = equipment.reduce(
    (sum, eq) => sum + eq.totalUnits * (eq.purchasePrice || 0),
    0
  );

  return {
    ingredients,
    processedIngredients,
    unifiedIngredients,
    stockLogs,
    processingLogs,
    equipment,
    equipmentLogs,
    metrics: {
      // Bahan Baku & Olahan
      totalIngredientsCount,
      totalProcessedCount,
      totalStockSum,
      criticalIngredients,
      criticalCount,
      outOfStockCount: ingredients.filter((i) => i.stockQuantity <= 0).length,
      lowStockCount: ingredients.filter((i) => i.stockQuantity > 0 && i.stockQuantity <= i.minStock).length,
      rawInventoryValue,
      processedInventoryValue,
      totalInventoryValue,

      // Peralatan
      totalEquipmentTypes,
      totalEquipmentUnits,
      goodConditionUnits,
      maintenanceUnits,
      damagedUnits,
      totalEquipmentAssetValue,
    },
    getStockStatus,

    // Bahan Baku Actions
    addIngredient: (data: {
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
    }) => inventoryStore.addIngredient(data),

    updateIngredient: (
      id: string,
      data: Partial<Omit<InventoryIngredientItem, 'id'>>
    ) => inventoryStore.updateIngredient(id, data),

    deleteIngredient: (id: string) => inventoryStore.deleteIngredient(id),

    addStock: (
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
    ) => inventoryStore.addStock(ingredientId, amount, notes, options),

    reduceStock: (
      ingredientId: string,
      amount: number,
      type: 'pemakaian' | 'rusak' | 'terbuang' | 'penyesuaian' | 'kedaluwarsa' | 'lainnya',
      notes: string,
      actor?: string,
      outlet?: string
    ) => inventoryStore.reduceStock(ingredientId, amount, type, notes, actor, outlet),

    adjustStock: (
      ingredientId: string,
      actualStock: number,
      reason: string,
      actor?: string,
      outlet?: string
    ) => inventoryStore.adjustStock(ingredientId, actualStock, reason, actor, outlet),

    // Bahan Olahan Actions
    processIngredients: (params: {
      outlet: string;
      processedId?: string;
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
    }) => inventoryStore.processIngredients(params),

    reduceProcessedStock: (
      id: string,
      amount: number,
      type: 'pemakaian' | 'rusak' | 'terbuang' | 'penyesuaian',
      notes: string,
      actor?: string,
      outlet?: string
    ) => inventoryStore.reduceProcessedStock(id, amount, type, notes, actor, outlet),

    adjustProcessedStock: (
      id: string,
      actualStock: number,
      reason: string,
      actor?: string,
      outlet?: string
    ) => inventoryStore.adjustProcessedStock(id, actualStock, reason, actor, outlet),

    deleteProcessedIngredient: (id: string) => inventoryStore.deleteProcessedIngredient(id),

    // Transfer Stok Antar-Outlet
    transferStock: (params: {
      itemType: 'bahan_baku' | 'bahan_olahan';
      itemId: string;
      fromOutlet: string;
      toOutlet: string;
      amount: number;
      notes?: string;
      actor?: string;
    }) => inventoryStore.transferStock(params),

    // Peralatan Actions (Preserved)
    addEquipment: (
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
    ) => inventoryStore.addEquipment(data, financialIntegration),

    updateEquipment: (
      id: string,
      data: Partial<Omit<EquipmentItem, 'id'>>
    ) => inventoryStore.updateEquipment(id, data),

    recordEquipmentMaintenance: (
      id: string,
      notes: string,
      cost?: number,
      financialIntegration?: {
        recordExpense: boolean;
        paymentAccount: PaymentAccountType;
        pic?: string;
      }
    ) => inventoryStore.recordEquipmentMaintenance(id, notes, cost, financialIntegration),

    recordEquipmentDamage: (
      id: string,
      condition: 'Perlu Perbaikan' | 'Rusak',
      notes: string,
      actor?: string
    ) => inventoryStore.recordEquipmentDamage(id, condition, notes, actor),

    adjustEquipmentUnits: (
      id: string,
      actualUnits: number,
      reason: string,
      actor?: string
    ) => inventoryStore.adjustEquipmentUnits(id, actualUnits, reason, actor),

    deleteEquipment: (id: string) => inventoryStore.deleteEquipment(id),
  };
}
