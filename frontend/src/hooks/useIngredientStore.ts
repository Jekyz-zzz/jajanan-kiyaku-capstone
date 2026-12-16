import { useEffect, useState } from 'react';
import {
  ingredientStore,
  IngredientInput,
  IngredientPriceUpdateInput,
  IngredientPriceHistoryEntry,
  IngredientMutationResult,
  IngredientDeleteResult,
  IngredientUsageInfo,
} from '../data/ingredientStore';
import { IngredientItem } from '../data/productHppData';

export function useIngredientStore(options?: { includeInactive?: boolean }) {
  const includeInactive = options?.includeInactive ?? true;

  const [ingredients, setIngredients] = useState<IngredientItem[]>(() =>
    ingredientStore.getIngredients({ includeInactive })
  );
  const [priceHistory, setPriceHistory] = useState<IngredientPriceHistoryEntry[]>(() =>
    ingredientStore.getAllPriceHistory()
  );

  useEffect(() => {
    setIngredients(ingredientStore.getIngredients({ includeInactive }));
    setPriceHistory(ingredientStore.getAllPriceHistory());
    const unsubscribe = ingredientStore.subscribe(() => {
      setIngredients(ingredientStore.getIngredients({ includeInactive }));
      setPriceHistory(ingredientStore.getAllPriceHistory());
    });
    return unsubscribe;
  }, [includeInactive]);

  const addIngredient = (input: IngredientInput): IngredientMutationResult => {
    return ingredientStore.addIngredient(input);
  };

  const addIngredientAsync = (input: IngredientInput): Promise<IngredientMutationResult> => {
    return ingredientStore.addIngredientAsync(input);
  };

  const updateIngredient = (
    id: string,
    updates: Partial<IngredientInput>
  ): IngredientMutationResult => {
    return ingredientStore.updateIngredient(id, updates);
  };

  const updateIngredientAsync = (
    id: string,
    updates: Partial<IngredientInput>
  ): Promise<IngredientMutationResult> => {
    return ingredientStore.updateIngredientAsync(id, updates);
  };

  const updateIngredientPrice = (
    id: string,
    priceInput: IngredientPriceUpdateInput
  ): IngredientMutationResult => {
    return ingredientStore.updateIngredientPrice(id, priceInput);
  };

  const updateIngredientPriceAsync = (
    id: string,
    priceInput: IngredientPriceUpdateInput
  ): Promise<IngredientMutationResult> => {
    return ingredientStore.updateIngredientPriceAsync(id, priceInput);
  };

  const deleteIngredient = (id: string): IngredientDeleteResult => {
    return ingredientStore.deleteIngredient(id);
  };

  const deleteIngredientAsync = (id: string): Promise<IngredientDeleteResult> => {
    return ingredientStore.deleteIngredientAsync(id);
  };

  const getIngredientUsageInfo = (id: string): IngredientUsageInfo => {
    return ingredientStore.getIngredientUsageInfo(id);
  };

  const getIngredientById = (id: string): IngredientItem | undefined => {
    return ingredientStore.getIngredientById(id);
  };

  const findIngredientByName = (name: string): IngredientItem | undefined => {
    return ingredientStore.findIngredientByName(name);
  };

  const getPriceHistory = (ingredientId: string): IngredientPriceHistoryEntry[] => {
    return ingredientStore.getPriceHistory(ingredientId);
  };

  return {
    ingredients,
    priceHistory,
    addIngredient,
    addIngredientAsync,
    updateIngredient,
    updateIngredientAsync,
    updateIngredientPrice,
    updateIngredientPriceAsync,
    deleteIngredient,
    deleteIngredientAsync,
    getIngredientUsageInfo,
    getIngredientById,
    findIngredientByName,
    getPriceHistory,
  };
}
