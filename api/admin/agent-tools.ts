import { pool, reject, validSession, type ApiReq, type ApiRes } from "../_server.js";

type ReadOnlyTool = {
  name: string;
  description: string;
  run: () => Promise<unknown>;
};

const toolCatalog = [
  { name: "menu.unavailable_items", description: "List unavailable menu item IDs; reads no customer or order data.", access: "staff_read_only", dataClass: "internal_catalogue", output: "bounded_ids" },
  { name: "orders.queue_summary", description: "Order counts by status and fulfillment for the last 14 days; aggregate only.", access: "staff_read_only", dataClass: "confidential_business_aggregate", output: "bounded_aggregate" },
  { name: "reservations.upcoming_summary", description: "Upcoming table-request counts by status for the next 30 days; aggregate only.", access: "staff_read_only", dataClass: "confidential_business_aggregate", output: "bounded_aggregate" },
  { name: "delivery.coverage_summary", description: "Delivery-order counts by status and pin/address-only coverage for the last 14 days; no addresses or coordinates.", access: "staff_read_only", dataClass: "confidential_business_aggregate", output: "bounded_aggregate" },
] as const;

const toolLoaders: Record<string, () => Promise<ReadOnlyTool>> = {
  "menu.unavailable_items": () => import("../../harness/servers/menu/unavailable-items.js"),
  "orders.queue_summary": () => import("../../harness/servers/orders/queue-summary.js"),
  "reservations.upcoming_summary": () => import("../../harness/servers/reservations/upcoming-summary.js"),
  "delivery.coverage_summary": () => import("../../harness/servers/delivery/coverage-summary.js"),
};

export default async function handler(req: ApiReq, res: ApiRes) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  // Staff sessions are intentionally scoped to /api/admin; keep this endpoint under that path.
  if (!validSession(req)) return reject(res, 401, "Staff authentication required.");
  if (req.method === "GET") return res.status(200).json({
    tools: toolCatalog,
    discovery: "Tool implementation is loaded only when invoked.",
    policy: { readOnly: true, humanApprovalRequiredForWrites: true, customerDataReturned: false },
  });
  if (req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return reject(res, 405, "Use GET or POST."); }
  const body = req.body as { tool?: unknown } | undefined;
  const toolName = typeof body?.tool === "string" ? body.tool : "";
  const loadTool = toolLoaders[toolName];
  if (!loadTool) return reject(res, 404, "Unknown tool.");
  if (!process.env.DATABASE_URL) return reject(res, 503, "Database unavailable.");
  try {
    const tool = await loadTool();
    const result = await tool.run();
    return res.status(200).json({ ok: true, tool: tool.name, result, bounded: true, readOnly: true });
  } catch (error) {
    console.error("agent_tool_failed", error instanceof Error ? error.message : "unknown");
    return reject(res, 503, "Tool execution failed.");
  }
}
