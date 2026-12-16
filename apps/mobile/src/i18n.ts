import { useCallback, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

export type CustomerLanguage = "en" | "am";
const LANGUAGE_KEY = "cloudl.language.v1";

export function useCustomerLanguage() {
  const [language, setLanguageState] = useState<CustomerLanguage>("en");

  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(LANGUAGE_KEY)
      .then((saved) => {
        if (active && (saved === "en" || saved === "am")) setLanguageState(saved);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const setLanguage = useCallback((next: CustomerLanguage) => {
    setLanguageState(next);
    void SecureStore.setItemAsync(LANGUAGE_KEY, next).catch(() => undefined);
  }, []);

  return { language, setLanguage };
}

export function tr(language: CustomerLanguage, english: string, amharic: string) {
  return language === "am" ? amharic : english;
}

const STATUS_LABELS: Record<string, [string, string]> = {
  received: ["Received", "ተቀብሏል"],
  pending: ["Pending", "በመጠባበቅ ላይ"],
  needs_clarification: ["Needs clarification", "ተጨማሪ ማብራሪያ ያስፈልጋል"],
  accepted: ["Accepted", "ተቀባይነት አግኝቷል"],
  confirmed: ["Confirmed", "ተረጋግጧል"],
  preparing: ["Preparing", "በዝግጅት ላይ"],
  ready: ["Ready", "ዝግጁ ነው"],
  out_for_delivery: ["Out for delivery", "ለማድረስ ተልኳል"],
  delivered: ["Delivered", "ደርሷል"],
  completed: ["Completed", "ተጠናቋል"],
  cancelled: ["Cancelled", "ተሰርዟል"],
  rejected: ["Declined", "ውድቅ ተደርጓል"],
  unpaid: ["Unpaid", "ያልተከፈለ"],
  awaiting_transfer: ["Awaiting transfer", "የባንክ ሂሳብ ዝውውር በመጠባበቅ ላይ"],
  submitted: ["Submitted", "ቀርቧል"],
  paid: ["Paid", "ተከፍሏል"],
  partially_paid: ["Partially paid", "በከፊል ተከፍሏል"],
  pickup: ["Pickup", "በራስ መውሰድ"],
  delivery: ["Delivery", "ማድረስ"],
  dine_in: ["Dine in", "በምግብ ቤቱ መመገብ"],
  cash: ["Cash", "ጥሬ ገንዘብ"],
};

export function localizedStatus(value: string, language: CustomerLanguage) {
  const known = STATUS_LABELS[value];
  if (known) return known[language === "am" ? 1 : 0];
  return value.replace(/_/g, " ").replace(/\\b\\w/g, (letter) => letter.toUpperCase());
}
