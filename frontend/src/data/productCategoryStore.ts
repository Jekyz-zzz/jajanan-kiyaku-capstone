// ============================================================================
// PRODUCT CATEGORY STORE (PERSISTENT & DYNAMIC)
// Default categories: 'Makanan', 'Minuman'
// Allows adding new categories dynamically with case-insensitive deduplication
// ============================================================================

export const DEFAULT_PRODUCT_CATEGORIES: string[] = ['Makanan', 'Minuman'];
const STORAGE_KEY_CATEGORIES = 'kiyaku_product_categories_v2';
const STORAGE_KEY_PRODUCTS = 'kiyaku_products_v2';

class ProductCategoryStore {
  private categories: string[] = [...DEFAULT_PRODUCT_CATEGORIES];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CATEGORIES);
      let loaded: string[] = [];

      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          loaded = parsed.map((c) => String(c).trim()).filter(Boolean);
        }
      }

      // Check existing saved products in case they have valid categories
      try {
        const savedProductsStr = localStorage.getItem(STORAGE_KEY_PRODUCTS);
        if (savedProductsStr) {
          const prods = JSON.parse(savedProductsStr);
          if (Array.isArray(prods)) {
            prods.forEach((p: any) => {
              if (p?.category && typeof p.category === 'string') {
                const cTrim = p.category.trim();
                if (cTrim && !loaded.some((l) => l.toLowerCase() === cTrim.toLowerCase())) {
                  loaded.push(cTrim);
                }
              }
            });
          }
        }
      } catch {
        // ignore product check error
      }

      // Combine defaults with loaded, preserving 'Makanan' and 'Minuman' at top
      const combined = [...DEFAULT_PRODUCT_CATEGORIES];
      loaded.forEach((cat) => {
        if (!combined.some((c) => c.toLowerCase() === cat.toLowerCase())) {
          combined.push(cat);
        }
      });

      this.categories = combined;
    } catch {
      this.categories = [...DEFAULT_PRODUCT_CATEGORIES];
    }
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(this.categories));
    } catch {
      // localStorage fallback
    }
    this.notify();
  }

  public subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  // --- GETTERS ---
  public getCategories(): string[] {
    return [...this.categories];
  }

  // --- MUTATIONS ---
  public addCategory(name: string): string {
    const trimmed = (name || '').trim();
    if (!trimmed) return '';

    // Check if category already exists (case-insensitive)
    const existing = this.categories.find(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      return existing;
    }

    // Append new category and persist
    this.categories.push(trimmed);
    this.persist();
    return trimmed;
  }

  public resetToDefaults() {
    this.categories = [...DEFAULT_PRODUCT_CATEGORIES];
    this.persist();
  }
}

export const productCategoryStore = new ProductCategoryStore();

