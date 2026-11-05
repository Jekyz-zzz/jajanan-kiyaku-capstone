export interface HppRecommendation {
  id?: string;
  productName: string;
  category: 'Makanan' | 'Minuman';
  hpp: number;
  recommendedPrice: number;
  margin: number;
  profit: number;
  suggestedOnlinePrice?: number;
  recipeNote?: string;
  defaultIngredients?: Array<{
    name: string;
    quantity: number;
    unit: string;
  }>;
}

class AiRecommendationBridge {
  private pendingRecommendation: HppRecommendation | null = null;
  private listeners: Set<(rec: HppRecommendation | null) => void> = new Set();

  public setRecommendation(rec: HppRecommendation) {
    this.pendingRecommendation = rec;
    this.notify();
  }

  public getPendingRecommendation(): HppRecommendation | null {
    return this.pendingRecommendation;
  }

  public consumePendingRecommendation(): HppRecommendation | null {
    const current = this.pendingRecommendation;
    this.pendingRecommendation = null;
    this.notify();
    return current;
  }

  public clear() {
    this.pendingRecommendation = null;
    this.notify();
  }

  public subscribe(listener: (rec: HppRecommendation | null) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l(this.pendingRecommendation));
  }
}

export const aiRecommendationBridge = new AiRecommendationBridge();

