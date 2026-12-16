import { useCallback, useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { ActivityIndicator, Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { editOrderItems, getMenu, getMenuAvailability, saveSmsPreferences, submitOrderFeedback, submitPaymentReference, trackOrder, type MenuItem, type TrackedOrder } from "../src/api/cloudl";

const TRACKING_PREFIX = "cloudl.order.tracking.";
const money = (value: number) => `${value.toLocaleString("en-US")} ETB`;
function statusLabel(value: string) { return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }

export default function TrackingScreen() {
  const params = useLocalSearchParams<{ reference?: string }>();
  const reference = typeof params.reference === "string" ? params.reference : "";
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [sendingReference, setSendingReference] = useState(false);
  const [notice, setNotice] = useState("");
  const [wantsSmsUpdates, setWantsSmsUpdates] = useState(false);
  const [wantsSmsMarketing, setWantsSmsMarketing] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [savingFeedback, setSavingFeedback] = useState(false);
  const [editingOrder, setEditingOrder] = useState(false);
  const [editMenu, setEditMenu] = useState<MenuItem[]>([]);
  const [editQuantities, setEditQuantities] = useState<Record<string, number>>({});
  const [editSoldOutIds, setEditSoldOutIds] = useState<string[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(async (refresh = false) => {
    if (!reference) { setError("The order reference is missing."); setLoading(false); return; }
    if (refresh) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const savedToken = await SecureStore.getItemAsync(`${TRACKING_PREFIX}${reference}`);
      if (!savedToken || !/^[A-Za-z0-9_-]{43}$/.test(savedToken)) {
        throw new Error("This device does not have the private tracking key. Use the original device or contact Cloud L with your order reference.");
      }
      setToken(savedToken);
      const result = await trackOrder(savedToken);
      if (result.public_reference !== reference) throw new Error("The private tracking key does not match this order.");
      setOrder(result);
      setWantsSmsUpdates(result.wants_sms_updates === true);
      setWantsSmsMarketing(result.wants_sms_marketing === true);
      if (result.feedback) {
        setFeedbackRating(result.feedback.rating);
        setFeedbackComment(result.feedback.comment ?? "");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Order tracking is temporarily unavailable.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [reference]);

  useEffect(() => { void load(); }, [load]);

  const canSubmitReference = !!order && order.payment_method !== "cash"
    && ["awaiting_transfer", "submitted"].includes(order.payment_status);

  const sendPaymentReference = async () => {
    if (!token || paymentReference.trim().length < 4 || sendingReference) return;
    setSendingReference(true); setError(""); setNotice("");
    try {
      const result = await submitPaymentReference(token, paymentReference.trim());
      setNotice(result.message);
      setPaymentReference("");
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not submit that payment reference.");
    } finally { setSendingReference(false); }
  };

  const savePreferences = async () => {
    if (!token || savingPreferences) return;
    setSavingPreferences(true); setError(""); setNotice("");
    try {
      const result = await saveSmsPreferences(token, wantsSmsUpdates, wantsSmsMarketing);
      setNotice(result.message);
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not update your preferences.");
    } finally { setSavingPreferences(false); }
  };

  const sendFeedback = async () => {
    if (!token || savingFeedback) return;
    setSavingFeedback(true); setError(""); setNotice("");
    try {
      const result = await submitOrderFeedback(token, feedbackRating, feedbackComment.trim());
      setNotice(result.message);
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not save your feedback.");
    } finally { setSavingFeedback(false); }
  };

  const beginEditing = async () => {
    if (!token || !order?.editable || editingOrder || savingEdit) return;
    setSavingEdit(true); setError(""); setNotice("");
    try {
      const [menu, availability] = await Promise.all([getMenu(), getMenuAvailability()]);
      const quantities: Record<string, number> = {};
      for (const item of order.reorderItems ?? []) quantities[item.id] = item.quantity;
      setEditMenu(menu.items);
      setEditSoldOutIds(availability.soldOutItemIds);
      setEditQuantities(quantities);
      setEditingOrder(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The current menu could not be loaded.");
    } finally { setSavingEdit(false); }
  };

  const saveEditedOrder = async () => {
    if (!token || savingEdit) return;
    const items = Object.entries(editQuantities).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => ({ id, quantity }));
    if (!items.length || items.length > 30 || items.some((item) => !Number.isInteger(item.quantity) || item.quantity > 10)) {
      setError("Choose between 1 and 30 menu items, with no more than 10 portions of each."); return;
    }
    setSavingEdit(true); setError(""); setNotice("");
    try {
      const result = await editOrderItems(token, items);
      setNotice(result.message);
      setEditingOrder(false);
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your order could not be updated.");
      if (cause && typeof cause === "object" && "code" in cause && cause.code === "order_not_editable") {
        setEditingOrder(false);
        await load(true);
      }
    } finally { setSavingEdit(false); }
  };

  const canLeaveFeedback = !!order && ["delivered", "completed"].includes(order.status);
  const payment = order?.payment_destination_snapshot;
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => router.replace("/")}><Text style={styles.back}>‹  Menu</Text></Pressable>
        <Text style={styles.headerTitle}>Order tracking</Text>
        <Pressable accessibilityRole="button" onPress={() => void load(true)}><Text style={styles.refresh}>{refreshing ? "…" : "Refresh"}</Text></Pressable>
      </View>
      {loading ? <View style={styles.loading}><ActivityIndicator color="#0B3D2E" size="large" /><Text style={styles.muted}>Loading your private order…</Text></View> : (
        <ScrollView contentContainerStyle={styles.content}>
          {error ? <View style={styles.errorBox}><Text style={styles.error}>{error}</Text><Pressable onPress={() => void load(true)} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View> : null}
          {order ? <>
            <View style={styles.hero}>
              <Text style={styles.kicker}>CLOUD L · PRIVATE ORDER</Text><Text style={styles.title}>{order.public_reference}</Text>
              <Text style={styles.status}>{statusLabel(order.status)}</Text>
              <Text style={styles.subtitle}>Your request is recorded. Cloud L staff will review availability and confirm the order.</Text>
            </View>
            {["delivered", "completed"].includes(order.status) && order.reorderItems?.length ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Enjoyed your order?</Text>
                <Text style={styles.helper}>Add the same items to a fresh basket. Current prices and availability will be checked before checkout.</Text>
                {order.reorderWarnings?.length ? <Text style={styles.helper}>{order.reorderWarnings.join("\n")}</Text> : null}
                <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/", params: { reorder: JSON.stringify(order.reorderItems?.map((item) => ({ id: item.id, quantity: item.quantity })) ?? []) } })} style={styles.submit}>
                  <Text style={styles.submitText}>Order these items again</Text>
                </Pressable>
              </View>
            ) : null}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Order summary</Text>
              {order.items.map((item, index) => <View key={`${item.name}-${index}`} style={styles.line}><View style={styles.lineCopy}><Text style={styles.itemName}>{item.name}</Text><Text style={styles.muted}>{item.quantity} × {money(item.unitPriceEtb)}</Text></View><Text style={styles.itemTotal}>{money(item.lineTotalEtb)}</Text></View>)}
              <View style={styles.totalRow}><Text style={styles.muted}>Menu subtotal</Text><Text style={styles.total}>{money(order.subtotal_etb)}</Text></View>
              {order.delivery_fee_etb !== null ? <View style={styles.totalRow}><Text style={styles.muted}>Delivery fee</Text><Text style={styles.total}>{money(order.delivery_fee_etb)}</Text></View> : null}
              {order.fulfillment === "delivery" && order.delivery_fee_etb === null ? <Text style={styles.helper}>Delivery fee and final total are pending staff confirmation.</Text> : order.total_etb !== null ? <View style={styles.totalRow}><Text style={styles.totalLabel}>Order total</Text><Text style={styles.total}>{money(order.total_etb)}</Text></View> : <Text style={styles.helper}>Final total will appear after staff confirms the order.</Text>}
            </View>
            {order.editable ? <View style={styles.section}>
              <Text style={styles.sectionTitle}>Change your order</Text>
              <Text style={styles.helper}>You can edit requested items while the order is still awaiting staff confirmation.</Text>
              {!editingOrder ? <Pressable accessibilityRole="button" disabled={savingEdit} onPress={() => void beginEditing()} style={[styles.submit, savingEdit && styles.disabled]}>{savingEdit ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Edit requested items</Text>}</Pressable> : <>
                {editMenu.map((item) => {
                  const quantity = editQuantities[item.id] ?? 0;
                  const soldOut = editSoldOutIds.includes(item.id);
                  return <View key={item.id} style={styles.editLine}>
                    <View style={styles.editCopy}><Text style={styles.itemName}>{item.name}</Text><Text style={styles.helper}>{money(item.priceEtb)}{soldOut ? " · Currently sold out" : ""}</Text></View>
                    <View style={styles.editControls}>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Remove one ${item.name}`} disabled={quantity === 0 || savingEdit} onPress={() => setEditQuantities((current) => ({ ...current, [item.id]: Math.max(0, quantity - 1) }))} style={styles.editQuantityButton}><Text style={styles.editQuantityText}>−</Text></Pressable>
                      <Text style={styles.editQuantity}>{quantity}</Text>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Add one ${item.name}`} disabled={soldOut || quantity >= 10 || savingEdit} onPress={() => setEditQuantities((current) => ({ ...current, [item.id]: quantity + 1 }))} style={[styles.editQuantityButton, (soldOut || quantity >= 10) && styles.disabled]}><Text style={styles.editQuantityText}>+</Text></Pressable>
                    </View>
                  </View>;
                })}
                <Pressable accessibilityRole="button" disabled={savingEdit} onPress={() => void saveEditedOrder()} style={[styles.submit, savingEdit && styles.disabled]}>{savingEdit ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Save changes to request</Text>}</Pressable>
                <Pressable accessibilityRole="button" disabled={savingEdit} onPress={() => setEditingOrder(false)} style={styles.cancelEdit}><Text style={styles.cancelEditText}>Cancel editing</Text></Pressable>
              </>}
            </View> : null}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Fulfillment and payment</Text>
              <Text style={styles.detailLabel}>Fulfillment</Text><Text style={styles.detailValue}>{statusLabel(order.fulfillment)}</Text>
              <Text style={styles.detailLabel}>Payment preference</Text><Text style={styles.detailValue}>{payment?.label ?? order.payment_method}</Text>
              <Text style={styles.detailLabel}>Payment status</Text><Text style={styles.detailValue}>{statusLabel(order.payment_status)}</Text>
              {payment?.payment_type === "manual_transfer" && order.payment_status !== "unpaid" ? <>
                <Text style={styles.paymentTitle}>Payment instructions</Text>
                {payment.bank_name ? <Text style={styles.detailValue}>Bank: {payment.bank_name}</Text> : null}
                {payment.recipient_name ? <Text style={styles.detailValue}>Account name: {payment.recipient_name}</Text> : null}
                {payment.account_number ? <Text style={styles.detailValue}>Account number: {payment.account_number}</Text> : null}
                {payment.phone_number ? <Text style={styles.detailValue}>Phone: {payment.phone_number}</Text> : null}
                {payment.merchant_id ? <Text style={styles.detailValue}>Merchant ID: {payment.merchant_id}</Text> : null}
                {payment.instructions ? <Text style={styles.helper}>{payment.instructions}</Text> : null}
                {payment.qr_code_data_url ? <Image accessibilityLabel="Cloud L payment QR code" source={{ uri: payment.qr_code_data_url }} resizeMode="contain" style={styles.qrImage} /> : null}
              </> : null}
              {canSubmitReference ? <>
                <Text style={styles.paymentTitle}>Submit transfer reference</Text>
                <TextInput value={paymentReference} onChangeText={setPaymentReference} placeholder="Transaction reference or receipt ID" maxLength={100} autoCapitalize="characters" style={styles.input} />
                <Pressable accessibilityRole="button" disabled={sendingReference || paymentReference.trim().length < 4} onPress={() => void sendPaymentReference()} style={[styles.submit, (sendingReference || paymentReference.trim().length < 4) && styles.disabled]}>{sendingReference ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Submit reference</Text>}</Pressable>
                <Text style={styles.helper}>Submitting a reference does not confirm payment. Cloud L staff must verify the transfer.</Text>
              </> : null}
            </View>
            {order.events.length ? <View style={styles.section}>
              <Text style={styles.sectionTitle}>Order updates</Text>
              {order.events.map((event, index) => <View key={`${event.at}-${index}`} style={styles.event}><View style={styles.eventDot} /><View style={styles.eventCopy}><Text style={styles.eventStatus}>{statusLabel(event.status)}</Text><Text style={styles.helper}>{event.message}</Text><Text style={styles.eventDate}>{new Date(event.at).toLocaleString()}</Text></View></View>)}
            </View> : null}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Message preferences</Text>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: wantsSmsUpdates }} onPress={() => setWantsSmsUpdates((value) => !value)} style={styles.preferenceRow}>
                <View style={[styles.checkbox, wantsSmsUpdates && styles.checkboxOn]}>{wantsSmsUpdates ? <Text style={styles.checkmark}>✓</Text> : null}</View>
                <Text style={styles.preferenceText}>SMS updates about this order</Text>
              </Pressable>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: wantsSmsMarketing }} onPress={() => setWantsSmsMarketing((value) => !value)} style={styles.preferenceRow}>
                <View style={[styles.checkbox, wantsSmsMarketing && styles.checkboxOn]}>{wantsSmsMarketing ? <Text style={styles.checkmark}>✓</Text> : null}</View>
                <View style={styles.preferenceCopy}><Text style={styles.preferenceText}>Occasional offers and marketing by SMS</Text><Text style={styles.helper}>This is separate from order updates. You can opt out at any time.</Text></View>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={savingPreferences} onPress={() => void savePreferences()} style={[styles.submit, savingPreferences && styles.disabled]}>
                {savingPreferences ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Save message preferences</Text>}
              </Pressable>
            </View>
            {canLeaveFeedback ? <View style={styles.section}>
              <Text style={styles.sectionTitle}>Your feedback</Text>
              {order.feedback ? <Text style={styles.helper}>Your saved rating: {order.feedback.rating}/5. You can update it below.</Text> : <Text style={styles.helper}>How was your Cloud L experience?</Text>}
              <View style={styles.ratingRow}>{[1, 2, 3, 4, 5].map((rating) => <Pressable key={rating} accessibilityRole="radio" accessibilityState={{ checked: feedbackRating === rating }} accessibilityLabel={`${rating} out of 5 stars`} onPress={() => setFeedbackRating(rating)} style={[styles.ratingButton, feedbackRating === rating && styles.ratingSelected]}><Text style={[styles.ratingText, feedbackRating === rating && styles.ratingTextSelected]}>{rating}</Text></Pressable>)}</View>
              <TextInput value={feedbackComment} onChangeText={setFeedbackComment} placeholder="Tell us what went well or what we can improve (optional)" multiline maxLength={1000} style={[styles.input, styles.feedbackInput]} />
              <Pressable accessibilityRole="button" disabled={savingFeedback} onPress={() => void sendFeedback()} style={[styles.submit, savingFeedback && styles.disabled]}>
                {savingFeedback ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Submit feedback</Text>}
              </Pressable>
            </View> : null}
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          </> : null}
          <Text style={styles.privacy}>This page uses a private tracking key stored securely on this device. Your public order reference alone cannot open these details.</Text>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F4EE" },
  header: { minHeight: 62, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#0B3D2E" },
  back: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  headerTitle: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  refresh: { color: "#D9E6DE", fontSize: 12, fontWeight: "700" },
  content: { padding: 18, paddingBottom: 42, gap: 14 },
  hero: { backgroundColor: "#0B3D2E", borderRadius: 20, padding: 20 },
  kicker: { color: "#B8D0C1", fontSize: 9, fontWeight: "800", letterSpacing: 1.5 },
  title: { color: "#FFFFFF", fontSize: 23, fontWeight: "900", marginTop: 9 },
  status: { alignSelf: "flex-start", color: "#0B3D2E", backgroundColor: "#DCEBE0", borderRadius: 20, overflow: "hidden", paddingHorizontal: 12, paddingVertical: 6, fontSize: 11, fontWeight: "900", marginTop: 12 },
  subtitle: { color: "#D9E6DE", fontSize: 11, lineHeight: 17, marginTop: 10 },
  section: { backgroundColor: "#FFFFFF", borderRadius: 16, borderWidth: 1, borderColor: "#E7E9E2", padding: 16, gap: 10 },
  sectionTitle: { color: "#172B22", fontSize: 16, fontWeight: "800", marginBottom: 3 },
  line: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: "#EEF0EA" },
  lineCopy: { flex: 1, gap: 3 },
  itemName: { color: "#25382D", fontSize: 12, fontWeight: "700" },
  itemTotal: { color: "#0B3D2E", fontSize: 12, fontWeight: "800" },
  muted: { color: "#7A867E", fontSize: 10, lineHeight: 15 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 5 },
  totalLabel: { color: "#263A2E", fontSize: 12, fontWeight: "800" },
  total: { color: "#0B3D2E", fontSize: 13, fontWeight: "900" },
  helper: { color: "#7A867E", fontSize: 10, lineHeight: 16 },
  detailLabel: { color: "#7A867E", fontSize: 10, fontWeight: "700", marginTop: 4 },
  detailValue: { color: "#263A2E", fontSize: 12, fontWeight: "700" },
  paymentTitle: { color: "#0B3D2E", fontSize: 12, fontWeight: "900", marginTop: 8 },
  qrImage: { width: 190, height: 190, alignSelf: "center", marginVertical: 8 },
  input: { minHeight: 46, borderWidth: 1, borderColor: "#DCE2DB", borderRadius: 11, paddingHorizontal: 12, color: "#1B2F24", fontSize: 13 },
  submit: { minHeight: 46, borderRadius: 12, backgroundColor: "#0B3D2E", alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.45 },
  submitText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  event: { flexDirection: "row", gap: 10, paddingVertical: 7 },
  eventDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#0B3D2E", marginTop: 4 },
  eventCopy: { flex: 1, gap: 3 },
  eventStatus: { color: "#263A2E", fontSize: 11, fontWeight: "800" },
  eventDate: { color: "#9AA39C", fontSize: 9, marginTop: 2 },
  errorBox: { backgroundColor: "#FFF0EC", borderRadius: 12, padding: 13, gap: 8 },
  error: { color: "#9D4035", fontSize: 12, lineHeight: 18 },
  retry: { alignSelf: "flex-start", backgroundColor: "#0B3D2E", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
  retryText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  notice: { color: "#0B3D2E", backgroundColor: "#E5F0E7", borderRadius: 10, padding: 12, fontSize: 11 },
  preferenceRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
  preferenceCopy: { flex: 1, gap: 3 },
  preferenceText: { color: "#263A2E", fontSize: 11, fontWeight: "700", flex: 1 },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1, borderColor: "#AAB6AC", alignItems: "center", justifyContent: "center" },
  checkboxOn: { backgroundColor: "#0B3D2E", borderColor: "#0B3D2E" },
  checkmark: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
  ratingRow: { flexDirection: "row", gap: 8 },
  ratingButton: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: "#CBD3CC", alignItems: "center", justifyContent: "center" },
  ratingSelected: { backgroundColor: "#0B3D2E", borderColor: "#0B3D2E" },
  ratingText: { color: "#52635A", fontSize: 13, fontWeight: "800" },
  ratingTextSelected: { color: "#FFFFFF" },
  feedbackInput: { minHeight: 88, paddingVertical: 12, textAlignVertical: "top" },
  editLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#EEF0EA" },
  editCopy: { flex: 1, gap: 3 },
  editControls: { flexDirection: "row", alignItems: "center", gap: 10 },
  editQuantityButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#E9EEE9", alignItems: "center", justifyContent: "center" },
  editQuantityText: { color: "#0B3D2E", fontSize: 18, fontWeight: "800" },
  editQuantity: { minWidth: 16, textAlign: "center", color: "#263A2E", fontSize: 12, fontWeight: "800" },
  cancelEdit: { minHeight: 40, alignItems: "center", justifyContent: "center" },
  cancelEditText: { color: "#65736A", fontSize: 11, fontWeight: "800" },
  privacy: { color: "#7A867E", fontSize: 9, lineHeight: 15, textAlign: "center", paddingHorizontal: 8 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
});
