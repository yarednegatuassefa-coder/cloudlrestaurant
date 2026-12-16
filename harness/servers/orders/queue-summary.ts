import { pool } from "../../../api/_server.js";

export const name = "orders.queue_summary";
export const description = "Return order counts grouped by status and fulfillment for the last 14 days. Aggregate only; no customer or order details.";

export async function run() {
  const result = await pool.query(
    `SELECT status, fulfillment, COUNT(*)::int AS count
       FROM public.orders
      WHERE created_at >= now() - interval '14 days'
      GROUP BY status, fulfillment
      ORDER BY status, fulfillment
      LIMIT 100`,
  );
  const rows = result.rows.map((row) => ({
    status: String(row.status),
    fulfillment: String(row.fulfillment),
    count: Number(row.count),
  }));
  return {
    windowDays: 14,
    rowCount: rows.length,
    totalOrders: rows.reduce((total, row) => total + row.count, 0),
    rows,
    truncated: rows.length === 100,
  };
}
