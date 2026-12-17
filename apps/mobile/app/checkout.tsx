import { useEffect, useMemo, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CloudLApiError, createOrder, getMenu, getMenuAvailability, getPaymentMethods, type CreateOrderPayload, type Fulfillment, type MenuItem, type PaymentMethod } from "../src/api/cloudl";
import { createTrackingToken } from "../src/security/tracking-token";
import { rememberOrder } from "../src/security/order-history";
import { localizedMessage, tr, useCustomerLanguage } from "../src/i18n";
import { DeliveryMapPicker } from "../src/components/DeliveryMapPicker";
import { enableOrderPush } from "../src/notifications/push";

type CartLine = { id: string; quantity: number };
type PendingCheckout = { fingerprint: string; token: string };
const PENDING_KEY = "cloudl.checkout.pending.v1";
const money = (value: number) => `${value.toLocaleString("en-US")} ETB`;

function parseCart(raw: string | undefined): CartLine[] {
  try {
    const value: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(value)) return [];
    const unique = new Map<string, number>();
    for (const row of value) {
      if (!row || typeof row.id !== "string" || !Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > 10) continue;
      unique.set(row.id, Math.min(10, (unique.get(row.id) ?? 0) + row.quantity));
    }
    return [...unique].slice(0, 30).map(([id, quantity]) => ({ id, quantity }));
  } catch { return []; }
}

export default function CheckoutScreen() {
  const { language, setLanguage } = useCustomerLanguage();
  const tx = (english: string, amharic: string) => tr(language, english, amharic);
  const params = useLocalSearchParams<{ cart?: string }>();
  const cartLines = useMemo(() => parseCart(params.cart), [params.cart]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [soldOutIds, setSoldOutIds] = useState<string[]>([]);
  const [availabilityReady, setAvailabilityReady] = useState(false);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [selectedMethod, setSelectedMethod] = useState("");
  const [loading, setLoading] = useState(true);
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [fulfillment, setFulfillment] = useState<Fulfillment>("pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryLandmark, setDeliveryLandmark] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [deliveryLatitude, setDeliveryLatitude] = useState<number | null>(null);
  const [deliveryLongitude, setDeliveryLongitude] = useState<number | null>(null);
  const [wantsPushUpdates, setWantsPushUpdates] = useState(false);
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [guestCount, setGuestCount] = useState("");
  const [tableNumber, setTableNumber] = useState("");
  const [wantsWhatsAppUpdates, setWantsWhatsAppUpdates] = useState(false);
  const [wantsSmsUpdates, setWantsSmsUpdates] = useState(false);
  const [wantsSmsMarketing, setWantsSmsMarketing] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([getMenu(), getMenuAvailability(), getPaymentMethods()]).then((results) => {
      if (!active) return;
      const [menuResult, availabilityResult, methodsResult] = results;
      if (menuResult.status === "fulfilled") setMenuItems(menuResult.value.items);
      else setError(menuResult.reason instanceof Error ? menuResult.reason.message : "The menu is unavailable.");
      if (availabilityResult.status === "fulfilled") {
        setSoldOutIds(availabilityResult.value.soldOutItemIds);
        setAvailabilityReady(true);
      }
      if (methodsResult.status === "fulfilled") {
        setMethods(methodsResult.value);
        setSelectedMethod(methodsResult.value.find((method) => method.payment_type === "cash")?.id ?? methodsResult.value[0]?.id ?? "");
      } else setError(methodsResult.reason instanceof Error ? methodsResult.reason.message : "Payment methods are unavailable.");
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const cart = useMemo(() => cartLines.flatMap((line) => {
    const item = menuItems.find((candidate) => candidate.id === line.id);
    return item ? [{ ...item, quantity: line.quantity }] : [];
  }), [cartLines, menuItems]);
  const subtotal = cart.reduce((sum, line) => sum + line.priceEtb * line.quantity, 0);
  const selectedPayment = methods.find((method) => method.id === selectedMethod);
  const unavailableItems = cartLines.filter((line) => soldOutIds.includes(line.id));
  const missingItems = cartLines.filter((line) => !menuItems.some((item) => item.id === line.id));

  const submit = async () => {
    if (submitting || submittingRef.current) return;
    setError("");
    if (!cartLines.length || cart.length !== cartLines.length || missingItems.length) {
      setError(tx("Your basket could not be verified against the current menu. Return to the menu and rebuild it.", "ቅርጫትዎን ከአሁኑ ምናሌ ጋር ማረጋገጥ አልተቻለም። ወደ ምናሌው ተመልሰው እንደገና ይምረጡ።")); return;
    }
    if (unavailableItems.length) { setError(tx("One or more items are sold out. Return to the menu and update your basket.", "ከቅርጫትዎ ውስጥ አንድ ወይም ከዚያ በላይ ምግቦች አልቀዋል። ወደ ምናሌው ተመልሰው ያስተካክሉ።")); return; }
    if (!availabilityReady || !methods.length || !selectedPayment) { setError(tx("Live availability and payment options must load before checkout.", "ትዕዛዝዎን ከመላክዎ በፊት የአሁኑ መገኘት እና የክፍያ አማራጮች መጫን አለባቸው።")); return; }
    if (customerName.trim().length < 2) { setError(tx("Enter your name.", "ስምዎን ያስገቡ።")); return; }
    const normalizedPhone = customerPhone.replace(/[\s().-]/g, "");
    if (!/^((\+251|251)?9\d{8}|09\d{8})$/.test(normalizedPhone)) { setError(tx("Enter a valid Ethiopian mobile number, such as +251 9… or 09…", "ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ፤ ለምሳሌ +251 9… ወይም 09…")); return; }
    if (fulfillment === "delivery" && deliveryAddress.trim().length < 5) { setError(tx("Enter the delivery area, street and building or house details.", "የማድረሻ አካባቢ፣ መንገድ እና የህንፃ ወይም የቤት ዝርዝር ያስገቡ።")); return; }
    if (fulfillment === "delivery" && (deliveryLatitude === null || deliveryLongitude === null)) { setError(tx("Select your delivery point on the map.", "በካርታው ላይ የማድረሻ ቦታዎን ይምረጡ።")); return; }
    const guests = guestCount.trim() ? Number(guestCount) : null;
    if (fulfillment === "dine_in" && guests !== null && (!Number.isInteger(guests) || guests < 1 || guests > 40)) {
      setError(tx("Guest count must be a whole number from 1 to 40.", "የእንግዶች ብዛት ከ1 እስከ 40 ያለ ሙሉ ቁጥር መሆን አለበት።")); return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    let orderRequestStarted = false;
    try {
      const liveAvailability = await getMenuAvailability();
      setSoldOutIds(liveAvailability.soldOutItemIds);
      setAvailabilityReady(true);
      if (cartLines.some((line) => liveAvailability.soldOutItemIds.includes(line.id))) {
        setError(tx("An item in your basket has just sold out. Remove it before placing your request.", "በቅርጫትዎ ያለ አንድ ምግብ አሁን አልቋል። ጥያቄዎን ከመላክዎ በፊት ያስወግዱት။")); return;
      }
      const payloadWithoutToken = {
        action: "create" as const,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        fulfillment,
        paymentMethod: selectedMethod,
        deliveryAddress: fulfillment === "delivery" ? deliveryAddress.trim() : "",
        deliveryLandmark: fulfillment === "delivery" ? deliveryLandmark.trim() : "",
        deliveryNotes: fulfillment === "delivery" ? deliveryNotes.trim() : "",
        deliveryLatitude: fulfillment === "delivery" ? deliveryLatitude : null,
        deliveryLongitude: fulfillment === "delivery" ? deliveryLongitude : null,
        specialInstructions: specialInstructions.trim(),
        guestCount: fulfillment === "dine_in" ? guests : null,
        tableNumber: fulfillment === "dine_in" ? tableNumber.trim() : "",
        wantsWhatsAppUpdates,
        wantsSmsUpdates,
        wantsSmsMarketing,
        items: cartLines,
      };
      const fingerprint = JSON.stringify(payloadWithoutToken);
      let pending: PendingCheckout | null = null;
      const saved = await SecureStore.getItemAsync(PENDING_KEY);
      if (saved) {
        try {
          const parsed = JSON.parse(saved) as PendingCheckout;
          if (/^[A-Za-z0-9_-]{43}$/.test(parsed.token)) {
            if (parsed.fingerprint !== fingerprint) {
              throw new Error("A previous checkout attempt may have reached Cloud L. Retry using the original details first; do not change the order until its result is resolved.");
            }
            pending = parsed;
          }
        } catch (cause) {
          if (cause instanceof Error && cause.message.includes("previous checkout attempt")) throw cause;
          pending = null;
        }
      }
      if (!pending) {
        pending = { fingerprint, token: await createTrackingToken() };
        await SecureStore.setItemAsync(PENDING_KEY, JSON.stringify(pending));
      }
      orderRequestStarted = true;
      const result = await createOrder({ ...payloadWithoutToken, trackingToken: pending.token } satisfies CreateOrderPayload);
      await rememberOrder(result.reference, pending.token);
      if (wantsPushUpdates) {
        try { await enableOrderPush(pending.token); }
        catch { /* Order creation is authoritative; push setup can be retried later. */ }
      }
      await SecureStore.setItemAsync("cloudl.cart.clear-on-focus", "1");
      await SecureStore.deleteItemAsync(PENDING_KEY);
      router.replace({ pathname: "/tracking", params: { reference: result.reference } });
    } catch (cause) {
      if (orderRequestStarted && cause instanceof CloudLApiError
        && typeof cause.status === "number" && cause.status >= 400 && cause.status < 500
        && cause.code !== "idempotency_key_reused") {
        // A definitive client rejection did not create an order. Keep the key on
        // 5xx/network ambiguity so a retry can safely recover a committed order.
        await SecureStore.deleteItemAsync(PENDING_KEY).catch(() => undefined);
      }
      setError(cause instanceof Error ? localizedMessage(cause.message, language) : tx("We could not submit the request. Your basket is still available; try again.", "ጥያቄዎን መላክ አልተቻለም። ቅርጫትዎ እንዳለ ይቆያል፤ እንደገና ይሞክሩ።"));
    } finally { submittingRef.current = false; setSubmitting(false); }
  };

  const fulfillmentOptions: Array<{ value: Fulfillment; label: string; detail: string }> = [
    { value: "pickup", label: tx("Pickup", "በራስ መውሰድ"), detail: tx("Collect at Cloud L", "ከ Cloud L ይውሰዱ") },
    { value: "delivery", label: tx("Delivery", "ማድረስ"), detail: tx("Staff confirms coverage and fee", "ሰራተኞች የማድረሻ አካባቢንና ክፍያን ያረጋግጣሉ") },
    { value: "dine_in", label: tx("Dine in", "በምግብ ቤቱ መመገብ"), detail: tx("For a table at the restaurant", "በምግብ ቤቱ ጠረጴዛ ላይ ለመመገብ") },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>{tx("‹  Menu", "‹  ምናሌ")}</Text></Pressable>
        <Text style={styles.headerTitle}>{tx("Checkout", "ትዕዛዝ ማጠናቀቅ")}</Text><View style={styles.languageSwitch}><Pressable accessibilityRole="button" accessibilityLabel="English" onPress={() => setLanguage("en")} style={[styles.languageOption, language === "en" && styles.languageActive]}><Text style={[styles.languageText, language === "en" && styles.languageTextActive]}>EN</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="አማርኛ" onPress={() => setLanguage("am")} style={[styles.languageOption, language === "am" && styles.languageActive]}><Text style={[styles.languageText, language === "am" && styles.languageTextActive]}>አማ</Text></Pressable></View>
      </View>
      {loading ? <View style={styles.loading}><ActivityIndicator color="#0B3D2E" size="large" /><Text style={styles.muted}>{tx("Loading live menu and payment options…", "የአሁኑ ምናሌና የክፍያ አማራጮች በመጫን ላይ…")}</Text></View> : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.intro}><Text style={styles.kicker}>{tx("YOUR ORDER REQUEST", "የትዕዛዝ ጥያቄዎ")}</Text><Text style={styles.title}>{tx("Review before we send.", "ከመላክዎ በፊት ይመርምሩ።")}</Text><Text style={styles.subtitle}>{tx("Cloud L staff will confirm availability and any delivery charge before preparation or payment.", "Cloud L ሰራተኞች ከዝግጅት ወይም ክፍያ በፊት የምግብ መገኘትንና የማድረሻ ክፍያን ያረጋግጣሉ።")}</Text></View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{tx("Your basket", "ቅርጫትዎ")}</Text>
            {cart.map((line) => <View key={line.id} style={styles.line}><View style={styles.lineCopy}><Text style={styles.lineName}>{language === "am" ? line.nameAmharic || line.name : line.name}</Text><Text style={styles.muted}>{line.quantity} × {money(line.priceEtb)}</Text></View><Text style={styles.lineTotal}>{money(line.quantity * line.priceEtb)}</Text></View>)}
            <View style={styles.totalRow}><Text style={styles.totalLabel}>{tx("Menu subtotal", "የምናሌ ንዑስ ድምር")}</Text><Text style={styles.total}>{money(subtotal)}</Text></View>
            <Text style={styles.helper}>{tx("Final amount may change if staff confirms a delivery charge. The server recalculates menu prices.", "ሰራተኞች የማድረሻ ክፍያ ካረጋገጡ የመጨረሻው ድምር ሊቀየር ይችላል። ሰርቨሩ የምናሌ ዋጋዎችን እንደገና ያሰላል።")}</Text>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{tx("Contact details", "የመገኛ መረጃ")}</Text>
            <Text style={styles.label}>{tx("Your name", "ስምዎ")}</Text><TextInput value={customerName} onChangeText={setCustomerName} placeholder={tx("Name for the order", "በትዕዛዙ ላይ የሚጠቀም ስም")} autoComplete="name" maxLength={120} style={styles.input} />
            <Text style={styles.label}>{tx("Ethiopian mobile number", "የኢትዮጵያ ሞባይል ቁጥር")}</Text><TextInput value={customerPhone} onChangeText={setCustomerPhone} placeholder="+251 9… or 09…" keyboardType="phone-pad" autoComplete="tel" maxLength={24} style={styles.input} />
            <Text style={styles.helper}>{tx("Used for order clarification and any updates you explicitly choose.", "ለትዕዛዝ ማብራሪያና እርስዎ ለመቀበል ለመረጡት ማሳወቂያ ይጠቅማል።")}</Text>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{tx("Fulfillment", "የትዕዛዝ አቀባበል")}</Text>
            {fulfillmentOptions.map((option) => <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: fulfillment === option.value }} onPress={() => setFulfillment(option.value)} style={[styles.option, fulfillment === option.value && styles.optionSelected]}><View style={styles.radioOuter}>{fulfillment === option.value ? <View style={styles.radioInner} /> : null}</View><View style={styles.optionCopy}><Text style={styles.optionTitle}>{option.label}</Text><Text style={styles.helper}>{option.detail}</Text></View></Pressable>)}
            {fulfillment === "delivery" ? <>
              <Text style={styles.label}>{tx("Delivery address", "የማድረሻ አድራሻ")}</Text><TextInput value={deliveryAddress} onChangeText={setDeliveryAddress} placeholder={tx("Area, street, building or house number", "አካባቢ፣ መንገድ፣ የህንፃ ወይም የቤት ቁጥር")} autoComplete="street-address" maxLength={400} style={styles.input} />
              <Text style={styles.label}>{tx("Landmark (optional)", "መለያ ቦታ (አማራጭ)")}</Text><TextInput value={deliveryLandmark} onChangeText={setDeliveryLandmark} placeholder={tx("Nearby place or building", "በአቅራቢያ ያለ ቦታ ወይም ህንፃ")} maxLength={200} style={styles.input} />
              <Text style={styles.label}>{tx("Delivery notes (optional)", "የማድረሻ ማስታወሻ (አማራጭ)")}</Text><TextInput value={deliveryNotes} onChangeText={setDeliveryNotes} placeholder={tx("Gate, floor or directions", "በር፣ ፎቅ ወይም መንገድ መግለጫ")} multiline maxLength={500} style={[styles.input, styles.multiline]} />
              <Text style={styles.label}>{tx("Choose delivery location", "የማድረሻ ቦታ ይምረጡ")}</Text><DeliveryMapPicker latitude={deliveryLatitude} longitude={deliveryLongitude} onSelect={(lat, lng) => { setDeliveryLatitude(lat); setDeliveryLongitude(lng); }} language={language} /><Text style={styles.helper}>{tx("Map coordinates are shared with Cloud L staff only to fulfil this delivery. Staff still confirms delivery coverage and the final fee.", "የካርታ መጋጠሚያዎች ይህንን ማድረስ ለማከናወን ብቻ ለ Cloud L ሰራተኞች ይጋራሉ። ሰራተኞች የማድረሻ አካባቢንና የመጨረሻ ክፍያን አሁንም ያረጋግጣሉ።")}</Text>
            </> : null}
            {fulfillment === "dine_in" ? <>
              <Text style={styles.label}>{tx("Number of guests (optional)", "የእንግዶች ብዛት (አማራጭ)")}</Text><TextInput value={guestCount} onChangeText={setGuestCount} keyboardType="number-pad" placeholder="1–40" maxLength={2} style={styles.input} />
              <Text style={styles.label}>{tx("Table number (optional)", "የጠረጴዛ ቁጥር (አማራጭ)")}</Text><TextInput value={tableNumber} onChangeText={setTableNumber} placeholder={tx("If already seated", "ቀድሞውኑ ተቀምጠው ከሆነ")} maxLength={40} style={styles.input} />
            </> : null}
            <Text style={styles.label}>{tx("Special instructions (optional)", "ልዩ መመሪያ (አማራጭ)")}</Text><TextInput value={specialInstructions} onChangeText={setSpecialInstructions} placeholder={tx("e.g. no onion", "ለምሳሌ ሽንኩርት አይጨምሩ")} multiline maxLength={500} style={[styles.input, styles.multiline]} />
            <Text style={styles.helper}>{tx("For allergies, please speak directly with Cloud L staff.", "ስለ አለርጂ ጉዳይ ከ Cloud L ሰራተኞች ጋር በቀጥታ ይነጋገሩ።")}</Text>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{tx("Payment preference", "የክፍያ ምርጫ")}</Text>
            {methods.map((method) => <Pressable key={method.id} accessibilityRole="radio" accessibilityState={{ checked: selectedMethod === method.id }} onPress={() => setSelectedMethod(method.id)} style={[styles.option, selectedMethod === method.id && styles.optionSelected]}><View style={styles.radioOuter}>{selectedMethod === method.id ? <View style={styles.radioInner} /> : null}</View><View style={styles.optionCopy}><Text style={styles.optionTitle}>{method.payment_type === "cash" ? tx("Cash", "ጥሬ ገንዘብ") : method.label}</Text><Text style={styles.helper}>{method.payment_type === "cash" ? (fulfillment === "delivery" ? "Pay on delivery" : fulfillment === "pickup" ? "Pay on pickup" : "Pay at the restaurant") : "Manual transfer details appear after Cloud L confirms the order and total."}</Text></View></Pressable>)}
            {!methods.length ? <Text style={styles.error}>{tx("No payment methods are currently available.", "በአሁኑ ጊዜ የክፍያ አማራጮች የሉም።")}</Text> : null}
            {selectedPayment?.payment_type === "manual_transfer" ? <Text style={styles.helper}>{tx("Do not transfer money now. Wait for staff to confirm the final amount and provide instructions on your private tracking page.", "አሁን ገንዘብ አያስተላልፉ። ሰራተኞች የመጨረሻውን ድምር እስኪያረጋግጡና በግል የክትትል ገጽዎ ላይ መመሪያ እስኪሰጡ ይጠብቁ።")}</Text> : null}
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{tx("Updates (optional)", "ማሳወቂያዎች (አማራጭ)")}</Text>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: wantsWhatsAppUpdates }} onPress={() => setWantsWhatsAppUpdates(!wantsWhatsAppUpdates)} style={styles.checkRow}><View style={[styles.checkbox, wantsWhatsAppUpdates && styles.checkboxOn]}>{wantsWhatsAppUpdates ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={styles.checkText}>{tx("I’d like order updates by WhatsApp. Staff will send these manually.", "ስለዚህ ትዕዛዝ በWhatsApp ማሳወቂያ እፈልጋለሁ። ሰራተኞች በእጅ ይልካሉ።")}</Text></Pressable>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: wantsPushUpdates }} onPress={() => setWantsPushUpdates(!wantsPushUpdates)} style={styles.checkRow}><View style={[styles.checkbox, wantsPushUpdates && styles.checkboxOn]}>{wantsPushUpdates ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={styles.checkText}>{tx("I agree to receive push notifications about this order on this device. I can disable them later.", "በዚህ መሣሪያ ላይ ስለዚህ ትዕዛዝ የሚመጡ ማሳወቂያዎችን ለመቀበል እስማማለሁ። በኋላ ማቦዘን እችላለሁ።")}</Text></Pressable>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: wantsSmsUpdates }} onPress={() => setWantsSmsUpdates(!wantsSmsUpdates)} style={styles.checkRow}><View style={[styles.checkbox, wantsSmsUpdates && styles.checkboxOn]}>{wantsSmsUpdates ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={styles.checkText}>{tx("I agree to SMS messages about this order. Standard SMS charges may apply.", "ስለዚህ ትዕዛዝ SMS መልዕክቶችን ለመቀበል እስማማለሁ። መደበኛ የSMS ክፍያ ሊኖር ይችላል።")}</Text></Pressable>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: wantsSmsMarketing }} onPress={() => setWantsSmsMarketing(!wantsSmsMarketing)} style={styles.checkRow}><View style={[styles.checkbox, wantsSmsMarketing && styles.checkboxOn]}>{wantsSmsMarketing ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={styles.checkText}>{tx("Separately, I agree to occasional offers and marketing by SMS. I can opt out at any time.", "በተለየ ሁኔታ፣ አልፎ አልፎ የሽያጭ ቅናሽና የማስታወቂያ SMS ለመቀበል እስማማለሁ። በማንኛውም ጊዜ መተው እችላለሁ።")}</Text></Pressable>
          </View>
          {error ? <View style={styles.errorBox}><Text style={styles.error}>{error}</Text></View> : null}
          {missingItems.length || unavailableItems.length ? <Text style={styles.error}>{tx("Your basket contains unavailable items. Return to the menu to update it.", "ቅርጫትዎ የማይገኙ ምግቦችን ይዟል። ወደ ምናሌው ተመልሰው ያስተካክሉ።")}</Text> : null}
          <Pressable accessibilityRole="button" disabled={submitting || !availabilityReady || !methods.length || !cart.length || !!missingItems.length || !!unavailableItems.length} onPress={() => void submit()} style={[styles.submit, (submitting || !availabilityReady || !methods.length || !cart.length || !!missingItems.length || !!unavailableItems.length) && styles.submitDisabled]}>
            {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>{tx("Place order request", "የትዕዛዝ ጥያቄ ይላኩ")} · {money(subtotal)}</Text>}
          </Pressable>
          <Text style={styles.disclaimer}>{tx("Your request is saved only after Cloud L’s server confirms it. This does not authorize payment or mean the order has been accepted. Never transfer money before staff confirms the final amount.", "ጥያቄዎ በ Cloud L ሰርቨር ከተረጋገጠ ብቻ ይመዘገባል። ይህ ክፍያን አያስፈቅድም ወይም ትዕዛዙ ተቀባይነት አግኝቷል ማለት አይደለም። ሰራተኞች የመጨረሻውን ድምር ከማረጋገጣቸው በፊት ገንዘብ አያስተላልፉ።")}</Text>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F4EE" },
  header: { minHeight: 62, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#0B3D2E" },
  back: { minWidth: 76, paddingVertical: 10 },
  backText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  headerTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  languageSwitch: { flexDirection: "row", backgroundColor: "#275748", borderRadius: 16, padding: 2 },
  languageOption: { minWidth: 31, paddingVertical: 6, alignItems: "center", borderRadius: 13 },
  languageActive: { backgroundColor: "#FFFFFF" },
  languageText: { color: "#D9E6DE", fontSize: 9, fontWeight: "800" },
  languageTextActive: { color: "#0B3D2E" },
  content: { padding: 18, paddingBottom: 44, gap: 14 },
  intro: { backgroundColor: "#0B3D2E", borderRadius: 20, padding: 20 },
  kicker: { color: "#B8D0C1", fontSize: 9, fontWeight: "800", letterSpacing: 1.5 },
  title: { color: "#FFFFFF", fontSize: 25, lineHeight: 31, fontWeight: "800", marginTop: 10 },
  subtitle: { color: "#D9E6DE", fontSize: 12, lineHeight: 18, marginTop: 7 },
  section: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#E7E9E2", gap: 10 },
  sectionTitle: { color: "#172B22", fontSize: 17, fontWeight: "800", marginBottom: 3 },
  line: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: "#EEF0EA" },
  lineCopy: { flex: 1, paddingRight: 10 },
  lineName: { color: "#25382D", fontSize: 13, fontWeight: "700" },
  lineTotal: { color: "#0B3D2E", fontSize: 13, fontWeight: "800" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 8 },
  totalLabel: { color: "#647168", fontSize: 12, fontWeight: "700" },
  total: { color: "#0B3D2E", fontSize: 16, fontWeight: "900" },
  label: { color: "#34463B", fontSize: 11, fontWeight: "800", marginTop: 4 },
  input: { minHeight: 46, borderWidth: 1, borderColor: "#DCE2DB", borderRadius: 11, backgroundColor: "#FCFCFA", paddingHorizontal: 12, color: "#1B2F24", fontSize: 13 },
  multiline: { minHeight: 78, textAlignVertical: "top", paddingTop: 12 },
  helper: { color: "#7A867E", fontSize: 10, lineHeight: 15 },
  muted: { color: "#7A867E", fontSize: 12 },
  option: { flexDirection: "row", alignItems: "center", gap: 11, borderWidth: 1, borderColor: "#E2E7E1", borderRadius: 12, padding: 12 },
  optionSelected: { borderColor: "#0B3D2E", backgroundColor: "#F1F6F1" },
  radioOuter: { width: 19, height: 19, borderRadius: 10, borderWidth: 1.5, borderColor: "#718078", alignItems: "center", justifyContent: "center" },
  radioInner: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#0B3D2E" },
  optionCopy: { flex: 1, gap: 3 },
  optionTitle: { color: "#1C2D24", fontSize: 12, fontWeight: "800" },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 5 },
  checkbox: { width: 19, height: 19, borderRadius: 5, borderWidth: 1, borderColor: "#AAB6AD", alignItems: "center", justifyContent: "center" },
  checkboxOn: { backgroundColor: "#0B3D2E", borderColor: "#0B3D2E" },
  checkmark: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  checkText: { flex: 1, color: "#56645B", fontSize: 11, lineHeight: 16 },
  errorBox: { backgroundColor: "#FFF0EC", borderRadius: 12, padding: 12 },
  error: { color: "#9D4035", fontSize: 12, lineHeight: 18 },
  submit: { minHeight: 52, borderRadius: 15, backgroundColor: "#0B3D2E", alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  submitDisabled: { opacity: 0.45 },
  submitText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
  disclaimer: { color: "#7A867E", fontSize: 10, lineHeight: 16, textAlign: "center", paddingHorizontal: 8 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
});
