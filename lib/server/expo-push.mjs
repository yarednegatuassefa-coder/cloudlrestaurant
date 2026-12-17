export async function dispatchExpoOrderUpdate(pool, orderId, reference, status, message) {
  const result = await pool.query(
    "SELECT expo_push_token FROM public.customer_push_tokens WHERE order_id=$1 AND is_active=true",
    [orderId],
  );
  if (!result.rowCount) return { sent: 0 };
  const messages = result.rows.map((row) => ({
    to: row.expo_push_token,
    sound: "default",
    title: "Cloud L order update",
    body: String(message).slice(0, 180),
    channelId: "order-updates",
    data: { reference, status },
  }));
  let sent = 0;
  for (let offset = 0; offset < messages.length; offset += 100) {
    const batch = messages.slice(offset, offset + 100);
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { Accept: "application/json", "Accept-encoding": "gzip, deflate", "Content-Type": "application/json" },
      body: JSON.stringify(batch),
    });
    if (!response.ok) throw new Error("Expo push gateway rejected the request.");
    const payload = await response.json();
    const tickets = Array.isArray(payload.data) ? payload.data : [payload.data];
    sent += tickets.filter((ticket) => ticket?.status === "ok").length;
  }
  return { sent };
}
