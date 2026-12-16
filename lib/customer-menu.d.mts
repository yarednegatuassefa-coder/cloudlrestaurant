import type { CatalogueItem } from "./catalogue.mjs";

export type CustomerMenuItem = Omit<CatalogueItem, "price"> & { priceEtb: number };
export type CustomerMenu = { currency: "ETB"; items: CustomerMenuItem[] };

export function getCustomerMenu(): CustomerMenu;
