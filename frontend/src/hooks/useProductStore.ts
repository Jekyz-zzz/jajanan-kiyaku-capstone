import { useState, useEffect } from 'react';
import { productStore } from '../data/productStore';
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

  const updateProduct = (id: string, updates: Partial<ProductItem>) => {
    return productStore.updateProduct(id, updates);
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
    updateProduct,
    deleteProduct,
    getProductById,
  };
}

