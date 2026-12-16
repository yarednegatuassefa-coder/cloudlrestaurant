import { pool } from "../../../api/_server.js";

export const name = "delivery.coverage_summary";
export const description = "Return delivery-order counts grouped by order status and whether a customer-selected pin exists for the last 14 days. No addresses or coordinates are returned.";

export async function run() {
  const result = await pool.query(
    `SELECT status,
            CASE
              WHEN delivery_latitude IS NOT NULL AND delivery_longitude IS NOT NULL THEN 'pin_selected'
              ELSE 'written_address_only'
            END AS location_method,
            COUNT(*)::int AS count
       FROM public.orders
      WHERE fulfillment = 'delivery'
        AND created_at >= now() - interval '14 days'
      GROUP BY status, location_method
      ORDER BY status, location_method
      LIMIT 100`,
  );
  const rows = result.rows.map((row) => ({
    status: String(row.status),
    locationMethod: String(row.location_method),
    count: Number(row.count),
  }));
  return {
    windowDays: 14,
    rowCount: rows.length,
    totalDeliveryOrders: rows.reduce((total, row) => total + row.count, 0),
    rows,
    truncated: rows.length === 100,
  };
}
