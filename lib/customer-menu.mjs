import { MENU_CATALOGUE } from "./catalogue.mjs";

const MENU_IMAGE_PATHS = {
  "food-non-fasting-dulet": "assets/restaurant/dishes/dulet-240.webp",
  "food-non-fasting-tibs": "assets/restaurant/dish-tibs-240.webp",
  "food-non-fasting-kuanta-firfir": "assets/restaurant/dishes/kuanta-firfir-240.webp",
  "food-non-fasting-tibs-firfir": "assets/restaurant/dishes/tibs-firfir-240.webp",
  "food-non-fasting-enkulal-firfir": "assets/restaurant/dishes/enkulal-firfir-240.webp",
  "food-non-fasting-bozena-shiro": "assets/restaurant/dishes/bozena-shiro-240.webp",
  "food-fasting-beyaynetu": "assets/restaurant/dish-beyaynetu-240.webp",
  "food-fasting-firfir": "assets/restaurant/dishes/firfir-240.webp",
  "food-fasting-dirkosh-firfir": "assets/restaurant/dishes/dirkosh-firfir-240.webp",
  "food-fasting-shiro-feses": "assets/restaurant/dishes/shiro-feses-240.webp",
  "food-fasting-tegabino": "assets/restaurant/dishes/tegabino-240.webp",
  "food-fasting-telba-fitfit": "assets/restaurant/dishes/telba-fitfit-240.webp",
  "food-fasting-shiro-fitfit": "assets/restaurant/dishes/shiro-fitfit-240.webp",
  "food-fasting-rice-with-vegetables": "assets/restaurant/dishes/rice-with-vegetables-240.webp",
  "food-fasting-macaroni-with-tomato-sauce": "assets/restaurant/dishes/macaroni-with-tomato-sauce-240.webp",
  "food-fasting-timatim-kurte-tomato-salad": "assets/restaurant/dishes/timatim-kurte-tomato-salad-240.webp",
  "food-fasting-pasta-with-tomato-sauce": "assets/restaurant/dishes/pasta-with-tomato-sauce-240.webp",
  "food-fasting-pasta-with-vegetables": "assets/restaurant/dishes/pasta-with-vegetables-240.webp",
  "food-fasting-chechebsa": "assets/restaurant/dishes/chechebsa-240.webp",
  "food-fasting-fatira": "assets/restaurant/dishes/fatira-240.webp",
  "food-american-special-pizza": "assets/restaurant/dish-special-pizza-240.webp",
  "food-american-cheese-pizza": "assets/restaurant/dishes/cheese-pizza-240.webp",
  "food-american-margherita-pizza": "assets/restaurant/dishes/margherita-pizza-240.webp",
  "food-american-tuna-pizza": "assets/restaurant/dishes/tuna-pizza-240.webp",
  "food-american-french-fries": "assets/restaurant/dishes/french-fries-240.webp",
  soda: "assets/drinks/soda-240.webp",
  ambo: "assets/drinks/ambo-240.webp",
  tea: "assets/drinks/tea-240.webp",
  "peanut-tea": "assets/drinks/peanut-tea-240.webp",
  "keshir-ginger-tea": "assets/drinks/keshir-ginger-tea-240.webp",
  "special-tea": "assets/drinks/special-tea-240.webp",
  "lemon-tea": "assets/drinks/lemon-tea-240.webp",
  macchiato: "assets/drinks/macchiato-240.webp",
  coffee: "assets/drinks/coffee-240.webp",
  cappuccino: "assets/drinks/cappuccino-240.webp",
  milk: "assets/drinks/milk-240.webp",
  "draft-beer": "assets/drinks/draft-beer-240.webp",
  beer: "assets/drinks/beer-240.webp",
  "special-beer": "assets/drinks/special-beer-240.webp",
  "gebeta-wine": "assets/drinks/wine-category-240.webp",
  "qine-wine": "assets/drinks/wine-category-240.webp",
  "guder-wine": "assets/drinks/wine-category-240.webp",
  "geez-wine": "assets/drinks/wine-category-240.webp",
  "bg-reserve-cabernet-sauvignon": "assets/drinks/wine-category-240.webp",
  "mary-taylor-wine-3l": "assets/drinks/wine-category-240.webp",
  "mary-taylor-wine-5l": "assets/drinks/wine-category-240.webp",
};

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
        ...(MENU_IMAGE_PATHS[id] ? { imageUrl: `https://www.cloudlrestaurant.com/${MENU_IMAGE_PATHS[id]}` } : {}),
        ...(size ? { size } : {}),
      };
    }),
  };
}
