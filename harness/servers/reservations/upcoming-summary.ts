import { pool } from "../../../api/_server.js";

export const name = "reservations.upcoming_summary";
export const description = "Return counts of upcoming table requests grouped by status for the next 30 days. Aggregate only; no guest or reservation details.";

export async function run() {
  const result = await pool.query(
    `SELECT status, COUNT(*)::int AS count
       FROM public.reservations
      WHERE requested_for >= now()
        AND requested_for < now() + interval '30 days'
      GROUP BY status
      ORDER BY status
      LIMIT 20`,
  );
  const rows = result.rows.map((row) => ({
    status: String(row.status),
    count: Number(row.count),
  }));
  return {
    horizonDays: 30,
    rowCount: rows.length,
    totalReservations: rows.reduce((total, row) => total + row.count, 0),
    rows,
    truncated: rows.length === 20,
  };
}
