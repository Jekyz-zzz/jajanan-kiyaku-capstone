import { useState, useEffect, useCallback } from 'react';
import { productCategoryStore } from '../data/productCategoryStore';

export function useProductCategories() {
  const [categories, setCategories] = useState<string[]>(() =>
    productCategoryStore.getCategories()
  );

  useEffect(() => {
    const unsubscribe = productCategoryStore.subscribe(() => {
      setCategories(productCategoryStore.getCategories());
    });
    return unsubscribe;
  }, []);

  const addCategory = useCallback((name: string) => {
    return productCategoryStore.addCategory(name);
  }, []);

  return {
    categories,
    addCategory,
  };
}

