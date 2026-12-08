export type CatalogueItem = {
  id: string;
  name: string;
  nameAmharic: string;
  price: number;
  size?: string;
};

export const MENU_CATALOGUE: CatalogueItem[];
export function getCatalogueItem(id: string): CatalogueItem;
