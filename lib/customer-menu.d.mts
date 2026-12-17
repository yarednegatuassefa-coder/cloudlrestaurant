import type { CatalogueItem } from "./catalogue.mjs";

export type MenuCategory = "Non-fasting" | "Fasting" | "American" | "Drinks";
export type CustomerMenuItem = Omit<CatalogueItem, "price"> & {
  priceEtb: number;
  category: MenuCategory;
  categoryAmharic: string;
  imageUrl?: string;
};
export type CustomerMenu = { currency: "ETB"; items: CustomerMenuItem[] };

export function getMenuCategory(id: string): MenuCategory;
export function getCustomerMenu(): CustomerMenu;
