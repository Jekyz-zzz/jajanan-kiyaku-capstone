import { useState, useEffect } from 'react';
import {
  inventoryStore,
  InventoryIngredientItem,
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

export function useInventoryStore() {
  const [ingredients, setIngredients] = useState<InventoryIngredientItem[]>(() =>
    inventoryStore.getIngredients()
  );
  const [equipment, setEquipment] = useState<EquipmentItem[]>(() =>
    inventoryStore.getEquipment()
  );
  const [stockLogs, setStockLogs] = useState<StockLog[]>(() =>
    inventoryStore.getStockLogs()
  );
  const [equipmentLogs, setEquipmentLogs] = useState<EquipmentLog[]>(() =>
    inventoryStore.getEquipmentLogs()
  );

  useEffect(() => {
    const unsubscribe = inventoryStore.subscribe(() => {
      setIngredients(inventoryStore.getIngredients());
      setEquipment(inventoryStore.getEquipment());
      setStockLogs(inventoryStore.getStockLogs());
      setEquipmentLogs(inventoryStore.getEquipmentLogs());
    });
    return unsubscribe;
  }, []);

  // --- BAHAN BAKU COMPUTED METRICS ---
  const totalIngredientsCount = ingredients.length;
  const totalStockSum = ingredients.reduce((sum, item) => sum + item.stockQuantity, 0);

  const outOfStockItems = ingredients.filter((item) => item.stockQuantity <= 0);
  const lowStockItems = ingredients.filter(
    (item) => item.stockQuantity > 0 && item.stockQuantity <= item.minStock
  );
  const criticalIngredients = [...outOfStockItems, ...lowStockItems];
  const criticalCount = criticalIngredients.length;

  const totalInventoryValue = ingredients.reduce(
    (sum, item) => sum + item.stockQuantity * item.unitPrice,
    0
  );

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
    equipment,
    stockLogs,
    equipmentLogs,
    metrics: {
      // Bahan Baku
      totalIngredientsCount,
      totalStockSum,
      criticalIngredients,
      criticalCount,
      outOfStockCount: outOfStockItems.length,
      lowStockCount: lowStockItems.length,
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
      category: IngredientCategory;
      unit: string;
      stockQuantity: number;
      minStock: number;
      unitPrice: number;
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
      financialIntegration?: {
        recordExpense: boolean;
        paymentAccount: PaymentAccountType;
        pricePerUnit?: number;
        pic?: string;
      }
    ) => inventoryStore.addStock(ingredientId, amount, notes, financialIntegration),
    reduceStock: (
      ingredientId: string,
      amount: number,
      type: 'pemakaian' | 'rusak' | 'kedaluwarsa' | 'lainnya',
      notes: string,
      actor?: string
    ) => inventoryStore.reduceStock(ingredientId, amount, type, notes, actor),
    adjustStock: (
      ingredientId: string,
      actualStock: number,
      reason: string,
      actor?: string
    ) => inventoryStore.adjustStock(ingredientId, actualStock, reason, actor),

    // Peralatan Actions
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
      delta: number,
      reason: string,
      actor?: string
    ) => inventoryStore.adjustEquipmentUnits(id, delta, reason, actor),
    deleteEquipment: (id: string) => inventoryStore.deleteEquipment(id),
  };
}

