import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { getSavedOrders, type SavedOrderReference } from "../src/security/order-history";
import { useCustomerLanguage } from "../src/i18n";

export default function OrdersScreen() {
  const { language, setLanguage } = useCustomerLanguage();
  const [orders, setOrders] = useState<SavedOrderReference[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const am = language === "am";

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try { setOrders(await getSavedOrders()); }
    catch { setError(am ? "የተቀመጡ ትዕዛዞችን መክፈት አልተቻለም።" : "Saved orders could not be opened on this device."); }
    finally { setLoading(false); }
  }, [am]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  {am ? "ምናሌ" : "Menu"}</Text></Pressable>
        <Text style={styles.brand}>CLOUD L</Text>
        <View style={styles.language}>
          <Pressable accessibilityRole="button" onPress={() => setLanguage("en")} style={[styles.langButton, !am && styles.langActive]}><Text style={[styles.langText, !am && styles.langTextActive]}>EN</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={() => setLanguage("am")} style={[styles.langButton, am && styles.langActive]}><Text style={[styles.langText, am && styles.langTextActive]}>አማ</Text></Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>{am ? "የእርስዎ CLOUD L" : "YOUR CLOUD L"}</Text>
          <Text style={styles.title}>{am ? "የእኔ ትዕዛዞች" : "Your orders"}</Text>
          <Text style={styles.subtitle}>{am ? "በዚህ መሣሪያ ላይ ያደረጉትን ትዕዛዞች በግል ይከታተሉ።" : "Privately reopen orders placed from this device."}</Text>
        </View>
        {loading ? <View style={styles.loading}><ActivityIndicator color="#0B3D2E" size="large" /><Text style={styles.muted}>{am ? "በመጫን ላይ…" : "Loading saved orders…"}</Text></View> : error ? (
          <View style={styles.section}><Text style={styles.error}>{error}</Text><Pressable accessibilityRole="button" onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>{am ? "እንደገና ሞክር" : "Try again"}</Text></Pressable></View>
        ) : orders.length ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{am ? "በዚህ መሣሪያ የተቀመጡ" : "Saved on this device"}</Text>
            {orders.map((order) => (
              <Pressable key={order.reference} accessibilityRole="button" onPress={() => router.push({ pathname: "/tracking", params: { reference: order.reference } })} style={styles.orderRow}>
                <View style={styles.orderIcon}><Text style={styles.orderIconText}>CL</Text></View>
                <View style={styles.orderCopy}>
                  <Text style={styles.reference}>{order.reference}</Text>
                  <Text style={styles.muted}>{new Date(order.savedAt).toLocaleString(am ? "am-ET" : "en-ET")}</Text>
                </View>
                <Text style={styles.open}>{am ? "ክፈት  ›" : "Open  ›"}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>⌑</Text>
            <Text style={styles.emptyTitle}>{am ? "ገና ትዕዛዝ የለም" : "No saved orders yet"}</Text>
            <Text style={styles.muted}>{am ? "ትዕዛዝ ከሰጡ በኋላ እዚህ ይታያል።" : "Orders you place from this device will appear here."}</Text>
            <Pressable accessibilityRole="button" onPress={() => router.replace("/")} style={styles.retry}><Text style={styles.retryText}>{am ? "ምናሌውን ይመልከቱ" : "Explore the menu"}</Text></Pressable>
          </View>
        )}
        <Text style={styles.privacy}>{am ? "የግል የመከታተያ ቁልፎች በዚህ መሣሪያ ደህንነቱ በተጠበቀ ማከማቻ ውስጥ ይቀመጣሉ። የትዕዛዝ ቁጥር ብቻ የትዕዛዝ ዝርዝርን ለማየት አይበቃም።" : "Private tracking keys stay in secure storage on this device. An order reference alone cannot reveal order details."}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F4EE" },
  header: { minHeight: 62, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#0B3D2E" },
  back: { minWidth: 70, paddingVertical: 10 },
  backText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  brand: { color: "#FFFFFF", fontSize: 14, fontWeight: "900", letterSpacing: 2 },
  language: { flexDirection: "row", borderRadius: 18, backgroundColor: "#245544", padding: 3 },
  langButton: { minWidth: 30, paddingVertical: 6, borderRadius: 14, alignItems: "center" },
  langActive: { backgroundColor: "#FFFFFF" },
  langText: { color: "#D8E6DC", fontSize: 9, fontWeight: "800" },
  langTextActive: { color: "#0B3D2E" },
  content: { padding: 18, paddingBottom: 42, gap: 14 },
  hero: { backgroundColor: "#0B3D2E", borderRadius: 23, padding: 22, minHeight: 150, justifyContent: "center" },
  eyebrow: { color: "#D9B66F", fontSize: 9, fontWeight: "900", letterSpacing: 1.4 },
  title: { color: "#FFFFFF", fontSize: 25, fontWeight: "900", marginTop: 10 },
  subtitle: { color: "#D9E6DE", fontSize: 12, lineHeight: 18, marginTop: 7 },
  section: { backgroundColor: "#FFFFFF", borderRadius: 18, borderWidth: 1, borderColor: "#E7EAE3", padding: 16, gap: 12 },
  sectionTitle: { color: "#172B22", fontSize: 15, fontWeight: "900" },
  orderRow: { minHeight: 66, flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 9, borderTopWidth: 1, borderTopColor: "#EEF0EA" },
  orderIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: "#EAF0E9", alignItems: "center", justifyContent: "center" },
  orderIconText: { color: "#0B3D2E", fontSize: 11, fontWeight: "900" },
  orderCopy: { flex: 1, gap: 4 },
  reference: { color: "#1B3327", fontSize: 12, fontWeight: "900", letterSpacing: 0.5 },
  muted: { color: "#7A867E", fontSize: 10, lineHeight: 15 },
  open: { color: "#0B3D2E", fontSize: 11, fontWeight: "900" },
  loading: { minHeight: 170, alignItems: "center", justifyContent: "center", gap: 10 },
  empty: { minHeight: 250, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "#FFFFFF", borderRadius: 18, padding: 22 },
  emptyIcon: { color: "#9AA89D", fontSize: 42 },
  emptyTitle: { color: "#263A2E", fontSize: 16, fontWeight: "900" },
  retry: { backgroundColor: "#0B3D2E", borderRadius: 14, paddingHorizontal: 18, paddingVertical: 11, marginTop: 8 },
  retryText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
  error: { color: "#9D4035", fontSize: 12 },
  privacy: { color: "#7A867E", fontSize: 9, lineHeight: 15, textAlign: "center", paddingHorizontal: 10 },
});
