import catalogueData from "../api/_catalog.json" with { type: "json" };

const seenIds = new Set();
for (const entry of catalogueData) {
  if (!entry || typeof entry.id !== "string" || !entry.id || seenIds.has(entry.id)) {
    throw new Error("The menu catalogue contains a missing or duplicate item ID.");
  }
  if (typeof entry.name !== "string" || !entry.name || typeof entry.nameAmharic !== "string" || !entry.nameAmharic) {
    throw new Error(`The menu catalogue entry ${entry.id} is missing a customer-facing name.`);
  }
  if (!Number.isSafeInteger(entry.price) || entry.price <= 0) {
    throw new Error(`The menu catalogue entry ${entry.id} has an invalid ETB price.`);
  }
  seenIds.add(entry.id);
}

export const MENU_CATALOGUE = catalogueData;
const catalogueById = new Map(MENU_CATALOGUE.map((entry) => [entry.id, entry]));

export function getCatalogueItem(id) {
  const entry = catalogueById.get(id);
  if (!entry) throw new Error(`Menu item ${id} is missing from the authoritative catalogue.`);
  return entry;
}
