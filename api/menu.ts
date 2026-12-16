import { getCustomerMenu } from "../lib/customer-menu.mjs";

type ApiReq = { method?: string };
type ApiRes = {
  status: (code: number) => ApiRes;
  setHeader: (name: string, value: string | number) => void;
  json: (data: unknown) => void;
};

export default function handler(req: ApiReq, res: ApiRes) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60, stale-while-revalidate=300");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.setHeader("Cache-Control", "no-store");
    return res.status(405).json({ error: "Use GET." });
  }

  return res.status(200).json(getCustomerMenu());
}
