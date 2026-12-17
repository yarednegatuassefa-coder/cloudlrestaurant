import * as SecureStore from "expo-secure-store";

const HISTORY_KEY = "cloudl.order.history.v1";
const TOKEN_PREFIX = "cloudl.order.tracking.";
const MAX_HISTORY = 20;

export type SavedOrderReference = { reference: string; savedAt: string };

function parseHistory(raw: string | null): SavedOrderReference[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((row): row is SavedOrderReference =>
      !!row && typeof row === "object"
      && typeof row.reference === "string"
      && /^CL-[A-Z0-9-]{8,40}$/.test(row.reference)
      && typeof row.savedAt === "string"
      && Number.isFinite(Date.parse(row.savedAt)),
    ).slice(0, MAX_HISTORY);
  } catch { return []; }
}

/** Persist the private tracking key and a local-only reference index on this device. */
export async function rememberOrder(reference: string, token: string) {
  if (!/^CL-[A-Z0-9-]{8,40}$/.test(reference) || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new Error("Invalid order history entry.");
  }
  await SecureStore.setItemAsync(`${TOKEN_PREFIX}${reference}`, token);
  try {
    const current = parseHistory(await SecureStore.getItemAsync(HISTORY_KEY));
    const next = [{ reference, savedAt: new Date().toISOString() }, ...current.filter((row) => row.reference !== reference)].slice(0, MAX_HISTORY);
    await SecureStore.setItemAsync(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // The tracking key is still stored. History indexing is best-effort only.
  }
}

export async function getSavedOrders() {
  return parseHistory(await SecureStore.getItemAsync(HISTORY_KEY));
}

export async function getSavedOrderToken(reference: string) {
  if (!/^CL-[A-Z0-9-]{8,40}$/.test(reference)) return null;
  return SecureStore.getItemAsync(`${TOKEN_PREFIX}${reference}`);
}

export async function removeSavedOrder(reference: string) {
  if (!/^CL-[A-Z0-9-]{8,40}$/.test(reference)) return;
  await SecureStore.deleteItemAsync(`${TOKEN_PREFIX}${reference}`);
  const current = parseHistory(await SecureStore.getItemAsync(HISTORY_KEY));
  await SecureStore.setItemAsync(HISTORY_KEY, JSON.stringify(current.filter((row) => row.reference !== reference)));
}
