
export interface ClothingItem {
  id: string;
  imageUrl: string;
  category: string;
  color: string;
  description: string;
  subCategory?: string;
}

export interface ShoppingItem {
  id: string;
  text: string;
  completed: boolean;
  addedAt: number;
}

export interface OutfitSuggestion {
  name: string;
  occasion: string;
  items: string[]; // IDs of clothing items owned
  accessories: string[]; // Jewelry, caps, etc.
  toBuy: string[]; // Items not owned that would improve the look
  reasoning: string;
}

export enum AppState {
  HOME = 'HOME',
  CAMERA = 'CAMERA',
  WARDROBE = 'WARDROBE',
  PLANNER = 'PLANNER',
  SHOPPING = 'SHOPPING'
}
