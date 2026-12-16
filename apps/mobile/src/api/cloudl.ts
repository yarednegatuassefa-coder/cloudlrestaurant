export const CLOUDL_API_ORIGIN = "https://www.cloudlrestaurant.com";

export type MenuItem = {
  id: string;
  name: string;
  nameAmharic: string;
  priceEtb: number;
  size?: string;
};

export type CustomerMenu = {
  currency: "ETB";
  items: MenuItem[];
};

export type MenuAvailability = {
  soldOutItemIds: string[];
};

export class CloudLApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "CloudLApiError";
  }
}

async function getJson<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${CLOUDL_API_ORIGIN}${path}`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new CloudLApiError("Could not connect to Cloud L. Check your connection and try again.");
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new CloudLApiError("Cloud L returned an unreadable response.", response.status);
  }

  if (!response.ok) {
    const message = data && typeof data === "object" && "error" in data && typeof data.error === "string"
      ? data.error
      : "Cloud L could not complete that request.";
    throw new CloudLApiError(message, response.status);
  }

  return data as T;
}

export function getMenu() {
  return getJson<CustomerMenu>("/api/menu");
}

export function getMenuAvailability() {
  return getJson<MenuAvailability>("/api/menu-availability");
}
