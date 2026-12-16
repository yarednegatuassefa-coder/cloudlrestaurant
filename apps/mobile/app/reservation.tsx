import { useRef, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { createReservation } from "../src/api/cloudl";
import { localizedMessage, useCustomerLanguage } from "../src/i18n";

export default function ReservationScreen() {
  const { language, setLanguage } = useCustomerLanguage();
  const languageRef = useRef(language);
  languageRef.current = language;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [partySize, setPartySize] = useState(2);
  const [notes, setNotes] = useState("");
  const [wantsSmsUpdates, setWantsSmsUpdates] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");

  const am = language === "am";
  const t = am ? {
    back: "ተመለስ", eyebrow: "CLOUD L · TABLE REQUEST", title: "ጠረጴዛ ይያዙ",
    subtitle: "የጠረጴዛ ጥያቄ ይላኩ። የ Cloud L ቡድን ቦታውን አረጋግጦ ያነጋግርዎታል።",
    details: "የእውቂያ መረጃ", fullName: "ሙሉ ስም", phone: "የስልክ ቁጥር",
    visit: "የጉብኝት ዝርዝር", date: "ቀን (YYYY-MM-DD)", time: "ሰዓት (HH:MM)",
    timezone: "የአዲስ አበባ ሰዓት (UTC+3)", guests: "እንግዶች", notes: "ተጨማሪ ማስታወሻ (አማራጭ)",
    sms: "ስለ የጠረጴዛ ጥያቄዬ በSMS መረጃ እፈልጋለሁ።",
    send: "የጠረጴዛ ጥያቄ ላክ", sending: "በመላክ ላይ…",
    rules: "ከ30 ደቂቃ በፊት እስከ 60 ቀን በፊት ጥያቄ ማቅረብ ይችላሉ። የስራ ሰዓት 7:00–21:00 ነው።",
    success: "ጥያቄዎ ደርሷል", pending: "ይህ ጥያቄ ገና አልተረጋገጠም። የ Cloud L ሰራተኞች እስኪያረጋግጡ ይጠብቁ።",
    ref: "የጥያቄ ቁጥር", done: "ወደ ምናሌው ተመለስ", nameError: "ስምዎን ያስገቡ።",
    phoneError: "ትክክለኛ የኢትዮጵያ ሞባይል ቁጥር ያስገቡ።",
    dateError: "ቀንና ሰዓት በትክክል ያስገቡ።",
  } : {
    back: "Menu", eyebrow: "CLOUD L · TABLE REQUEST", title: "Reserve a table",
    subtitle: "Send a table request. The Cloud L team will check availability and contact you to confirm.",
    details: "Contact details", fullName: "Full name", phone: "Mobile number",
    visit: "Your visit", date: "Date (YYYY-MM-DD)", time: "Time (HH:MM)",
    timezone: "Addis Ababa time (UTC+3)", guests: "Guests", notes: "Additional notes (optional)",
    sms: "I’d like SMS updates about this table request.",
    send: "Send table request", sending: "Sending…",
    rules: "Request at least 30 minutes ahead and up to 60 days in advance. Table requests are accepted from 07:00 to 21:00.",
    success: "Request received", pending: "This is not a confirmed reservation. Wait for Cloud L staff to confirm availability.",
    ref: "Request reference", done: "Back to menu", nameError: "Enter your name.",
    phoneError: "Enter a valid Ethiopian mobile number.",
    dateError: "Enter a valid date and time.",
  };

  const submit = async () => {
    if (submitting) return;
    setError("");
    if (name.trim().length < 2) { setError(t.nameError); return; }
    const normalizedPhone = phone.replace(/[\s().-]/g, "");
    if (!/^((\+251|251)?9\d{8}|09\d{8})$/.test(normalizedPhone)) { setError(t.phoneError); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { setError(t.dateError); return; }
    const requested = new Date(`${date}T${time}:00+03:00`);
    if (!Number.isFinite(requested.getTime()) || requested.toISOString().slice(0, 10) !== date) { setError(t.dateError); return; }
    setSubmitting(true);
    try {
      const result = await createReservation({
        action: "reservation-create",
        customerName: name.trim(),
        customerPhone: phone.trim(),
        partySize,
        requestedFor: requested.toISOString(),
        notes: notes.trim(),
        wantsSmsUpdates,
      });
      setReference(result.reference);
    } catch (cause) {
      setError(cause instanceof Error ? localizedMessage(cause.message, languageRef.current) : localizedMessage("We could not save your table request. Please try again or call Cloud L.", languageRef.current));
    } finally { setSubmitting(false); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  {t.back}</Text></Pressable>
        <Text style={styles.brand}>CLOUD L</Text>
        <View style={styles.language}>
          <Pressable accessibilityRole="button" onPress={() => setLanguage("en")} style={[styles.langButton, !am && styles.langActive]}><Text style={[styles.langText, !am && styles.langTextActive]}>EN</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={() => setLanguage("am")} style={[styles.langButton, am && styles.langActive]}><Text style={[styles.langText, am && styles.langTextActive]}>አማ</Text></Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {reference ? (
          <View style={styles.successCard}>
            <View style={styles.successMark}><Text style={styles.successMarkText}>✓</Text></View>
            <Text style={styles.eyebrow}>{t.eyebrow}</Text>
            <Text style={styles.title}>{t.success}</Text>
            <Text style={styles.referenceLabel}>{t.ref}</Text>
            <Text selectable style={styles.reference}>{reference}</Text>
            <Text style={styles.pending}>{t.pending}</Text>
            <Pressable accessibilityRole="button" onPress={() => router.replace("/")} style={styles.submit}><Text style={styles.submitText}>{t.done}</Text></Pressable>
          </View>
        ) : (
          <>
            <View style={styles.hero}>
              <View style={styles.orb} />
              <Text style={styles.eyebrow}>{t.eyebrow}</Text>
              <Text style={styles.title}>{t.title}</Text>
              <Text style={styles.subtitle}>{t.subtitle}</Text>
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t.details}</Text>
              <Text style={styles.label}>{t.fullName}</Text>
              <TextInput value={name} onChangeText={setName} placeholder={t.fullName} autoComplete="name" maxLength={120} style={styles.input} />
              <Text style={styles.label}>{t.phone}</Text>
              <TextInput value={phone} onChangeText={setPhone} placeholder="+251 9… or 09…" keyboardType="phone-pad" autoComplete="tel" maxLength={24} style={styles.input} />
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t.visit}</Text>
              <Text style={styles.label}>{t.date}</Text>
              <TextInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" maxLength={10} style={styles.input} />
              <Text style={styles.label}>{t.time}</Text>
              <TextInput value={time} onChangeText={setTime} placeholder="19:00" keyboardType="numbers-and-punctuation" maxLength={5} style={styles.input} />
              <Text style={styles.helper}>{t.timezone}</Text>
              <Text style={styles.label}>{t.guests}</Text>
              <View style={styles.partyRow}>
                <Pressable accessibilityRole="button" accessibilityLabel="Remove one guest" disabled={partySize <= 1} onPress={() => setPartySize((n) => Math.max(1, n - 1))} style={[styles.partyButton, partySize <= 1 && styles.dim]}><Text style={styles.partyButtonText}>−</Text></Pressable>
                <Text style={styles.partyCount}>{partySize}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Add one guest" disabled={partySize >= 20} onPress={() => setPartySize((n) => Math.min(20, n + 1))} style={[styles.partyButton, partySize >= 20 && styles.dim]}><Text style={styles.partyButtonText}>+</Text></Pressable>
                <Text style={styles.helper}>1–20</Text>
              </View>
              <Text style={styles.label}>{t.notes}</Text>
              <TextInput value={notes} onChangeText={setNotes} placeholder={t.notes} multiline maxLength={500} style={[styles.input, styles.multiline]} />
            </View>
            <View style={styles.section}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: wantsSmsUpdates }} onPress={() => setWantsSmsUpdates((v) => !v)} style={styles.consentRow}>
                <View style={[styles.checkbox, wantsSmsUpdates && styles.checkboxOn]}>{wantsSmsUpdates ? <Text style={styles.checkmark}>✓</Text> : null}</View>
                <Text style={styles.consentText}>{t.sms}</Text>
              </Pressable>
              <Text style={styles.helper}>{t.rules}</Text>
            </View>
            {error ? <View style={styles.errorBox}><Text style={styles.error}>{error}</Text></View> : null}
            <Pressable accessibilityRole="button" disabled={submitting} onPress={() => void submit()} style={[styles.submit, submitting && styles.dim]}>
              {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>{t.send}</Text>}
            </Pressable>
          </>
        )}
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
  content: { padding: 18, paddingBottom: 40, gap: 14 },
  hero: { backgroundColor: "#0B3D2E", borderRadius: 24, padding: 22, overflow: "hidden", minHeight: 180, justifyContent: "center" },
  orb: { position: "absolute", width: 190, height: 190, borderRadius: 95, borderWidth: 1, borderColor: "rgba(255,255,255,0.13)", right: -70, top: -75 },
  eyebrow: { color: "#D9B66F", fontSize: 9, fontWeight: "900", letterSpacing: 1.4 },
  title: { color: "#FFFFFF", fontSize: 26, lineHeight: 33, fontWeight: "900", marginTop: 10 },
  subtitle: { color: "#D9E6DE", fontSize: 12, lineHeight: 19, marginTop: 8 },
  section: { backgroundColor: "#FFFFFF", borderRadius: 18, borderWidth: 1, borderColor: "#E7EAE3", padding: 16, gap: 10 },
  sectionTitle: { color: "#172B22", fontSize: 16, fontWeight: "900", marginBottom: 2 },
  label: { color: "#405248", fontSize: 11, fontWeight: "800", marginTop: 3 },
  input: { minHeight: 46, borderWidth: 1, borderColor: "#DCE2DB", borderRadius: 11, backgroundColor: "#FCFCFA", paddingHorizontal: 12, color: "#1B2F24", fontSize: 13 },
  multiline: { minHeight: 82, paddingTop: 12, textAlignVertical: "top" },
  helper: { color: "#7A867E", fontSize: 10, lineHeight: 16 },
  partyRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  partyButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#E9F0EA", alignItems: "center", justifyContent: "center" },
  partyButtonText: { color: "#0B3D2E", fontSize: 20, fontWeight: "800" },
  partyCount: { color: "#172B22", fontSize: 17, fontWeight: "900", minWidth: 18, textAlign: "center" },
  dim: { opacity: 0.45 },
  consentRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 4 },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1, borderColor: "#AAB6AC", alignItems: "center", justifyContent: "center" },
  checkboxOn: { backgroundColor: "#0B3D2E", borderColor: "#0B3D2E" },
  checkmark: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
  consentText: { flex: 1, color: "#536259", fontSize: 11, lineHeight: 17 },
  errorBox: { backgroundColor: "#FFF0EC", borderRadius: 12, padding: 13 },
  error: { color: "#9D4035", fontSize: 12, lineHeight: 18 },
  submit: { minHeight: 52, borderRadius: 15, backgroundColor: "#0B3D2E", alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  submitText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
  successCard: { backgroundColor: "#FFFFFF", borderRadius: 22, borderWidth: 1, borderColor: "#E7EAE3", padding: 22, gap: 13, alignItems: "flex-start" },
  successMark: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#E5F0E7", alignItems: "center", justifyContent: "center" },
  successMarkText: { color: "#0B3D2E", fontSize: 25, fontWeight: "900" },
  referenceLabel: { color: "#7A867E", fontSize: 10, fontWeight: "800", marginTop: 8 },
  reference: { color: "#0B3D2E", fontSize: 18, fontWeight: "900", letterSpacing: 1 },
  pending: { color: "#7A6A46", fontSize: 11, lineHeight: 17, backgroundColor: "#FBF5E8", padding: 12, borderRadius: 10 },
});
