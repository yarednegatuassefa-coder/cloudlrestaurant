import { MENU_CATALOGUE } from "./catalogue.mjs";

const CATEGORY_LABELS = {
  "Non-fasting": "የፍስክ ምግቦች",
  Fasting: "የጾም ምግቦች",
  American: "አሜሪካን",
  Drinks: "መጠጦች",
};

/** Derive display categories from stable catalogue IDs, never from customer input. */
export function getMenuCategory(id) {
  if (id.startsWith("food-non-fasting-")) return "Non-fasting";
  if (id.startsWith("food-fasting-")) return "Fasting";
  if (id.startsWith("food-american-")) return "American";
  return "Drinks";
}

/**
 * Customer-facing menu contract.
 * Prices and item identity always come from the shared server catalogue.
 */
export function getCustomerMenu() {
  return {
    currency: "ETB",
    items: MENU_CATALOGUE.map(({ id, name, nameAmharic, price, size }) => {
      const category = getMenuCategory(id);
      return {
        id,
        name,
        nameAmharic,
        priceEtb: price,
        category,
        categoryAmharic: CATEGORY_LABELS[category],
        ...(size ? { size } : {}),
      };
    }),
  };
}
