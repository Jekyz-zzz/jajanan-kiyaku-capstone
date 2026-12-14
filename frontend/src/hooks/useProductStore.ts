import { useState, useEffect } from 'react';
import {
  productStore,
  ProductDeleteResult,
  ProductToggleResult,
  ProductUsageInfo,
} from '../data/productStore';
import { ProductItem } from '../data/productHppData';

export function useProductStore() {
  const [products, setProducts] = useState<ProductItem[]>(() => productStore.getProducts());

  useEffect(() => {
    const unsubscribe = productStore.subscribe(() => {
      setProducts(productStore.getProducts());
    });
    return unsubscribe;
  }, []);

  const addProduct = (product: Omit<ProductItem, 'id'>) => {
    return productStore.addProduct(product);
  };

  const addProductAsync = (product: Omit<ProductItem, 'id'>) => {
    return productStore.addProductAsync(product);
  };

  const updateProduct = (id: string, updates: Partial<ProductItem>) => {
    return productStore.updateProduct(id, updates);
  };

  const updateProductAsync = (id: string, updates: Partial<ProductItem>) => {
    return productStore.updateProductAsync(id, updates);
  };

  const toggleProductActive = (id: string, forceActive?: boolean): ProductToggleResult => {
    return productStore.toggleProductActive(id, forceActive);
  };

  const toggleProductActiveAsync = (
    id: string,
    forceActive?: boolean
  ): Promise<ProductToggleResult> => {
    return productStore.toggleProductActiveAsync(id, forceActive);
  };

  const getProductUsageInfo = (id: string): ProductUsageInfo => {
    return productStore.getProductUsageInfo(id);
  };

  const deleteProductSafe = (id: string): ProductDeleteResult => {
    return productStore.deleteProductSafe(id);
  };

  const deleteProductSafeAsync = (id: string): Promise<ProductDeleteResult> => {
    return productStore.deleteProductSafeAsync(id);
  };

  const deleteProduct = (id: string) => {
    return productStore.deleteProduct(id);
  };

  const getProductById = (id: string) => {
    return productStore.getProductById(id);
  };

  return {
    products,
    addProduct,
    addProductAsync,
    updateProduct,
    updateProductAsync,
    toggleProductActive,
    toggleProductActiveAsync,
    getProductUsageInfo,
    deleteProductSafe,
    deleteProductSafeAsync,
    deleteProduct,
    getProductById,
  };
}
