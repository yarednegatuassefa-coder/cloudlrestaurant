import { MENU_CATALOGUE } from "./catalogue.mjs";

/**
 * Customer-facing menu contract.
 * Prices and item identity always come from the shared server catalogue.
 */
export function getCustomerMenu() {
  return {
    currency: "ETB",
    items: MENU_CATALOGUE.map(({ id, name, nameAmharic, price, size }) => ({
      id,
      name,
      nameAmharic,
      priceEtb: price,
      ...(size ? { size } : {}),
    })),
  };
}
