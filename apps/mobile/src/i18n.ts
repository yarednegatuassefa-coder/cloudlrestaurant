import { useCallback, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

export type CustomerLanguage = "en" | "am";
const LANGUAGE_KEY = "cloudl.language.v1";

let currentLanguage: CustomerLanguage = "en";
let userChangedLanguage = false;
let hydrationStarted = false;
const languageListeners = new Set<(language: CustomerLanguage) => void>();

export function useCustomerLanguage() {
  const [language, setLanguageState] = useState<CustomerLanguage>(currentLanguage);

  useEffect(() => {
    const listener = (next: CustomerLanguage) => setLanguageState(next);
    languageListeners.add(listener);

    if (!hydrationStarted) {
      hydrationStarted = true;
      void SecureStore.getItemAsync(LANGUAGE_KEY)
        .then((saved) => {
          if (!userChangedLanguage && (saved === "en" || saved === "am")) {
            currentLanguage = saved;
            for (const notify of languageListeners) notify(saved);
          }
        })
        .catch(() => undefined);
    }

    return () => { languageListeners.delete(listener); };
  }, []);

  const setLanguage = useCallback((next: CustomerLanguage) => {
    userChangedLanguage = true;
    currentLanguage = next;
    for (const notify of languageListeners) notify(next);
    void SecureStore.setItemAsync(LANGUAGE_KEY, next).catch(() => undefined);
  }, []);

  return { language, setLanguage };
}

export function tr(language: CustomerLanguage, english: string, amharic: string) {
  return language === "am" ? amharic : english;
}

const STATUS_LABELS: Record<string, [string, string]> = {
  received: ["Received", "ተቀብሏል"],
  requested: ["Requested", "ተጠይቋል"],
  pending: ["Pending", "በመጠባበቅ ላይ"],
  needs_clarification: ["Needs clarification", "ተጨማሪ ማብራሪያ ያስፈልጋል"],
  accepted: ["Accepted", "ተቀባይነት አግኝቷል"],
  confirmed: ["Confirmed", "ተረጋግጧል"],
  preparing: ["Preparing", "በዝግጅት ላይ"],
  ready: ["Ready", "ዝግጁ ነው"],
  ready_for_pickup: ["Ready for pickup", "በራስ ለመውሰድ ዝግጁ ነው"],
  declined: ["Declined", "ውድቅ ተደርጓል"],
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


const MESSAGE_TRANSLATIONS: Record<string, string> = {
  "Order request received — awaiting staff confirmation.": "የትዕዛዝ ጥያቄው ደርሷል — የሰራተኞችን ማረጋገጫ በመጠባበቅ ላይ።",
  "Your requested items were updated. Cloud L will confirm availability and the final amount before preparing.": "የጠየቋቸው ምግቦች ተዘምነዋል። Cloud L ከዝግጅት በፊት መገኘታቸውንና የመጨረሻውን ድምር ያረጋግጣል።",
  "Manual payment reference submitted — awaiting staff verification.": "የእጅ ክፍያ ማረጋገጫ ቁጥር ቀርቧል — የሰራተኞችን ማረጋገጫ በመጠባበቅ ላይ።",
  "A previous checkout attempt may have reached Cloud L. Retry using the original details first; do not change the order until its result is resolved.": "የቀድሞ የትዕዛዝ ሙከራ ወደ Cloud L ደርሶ ሊሆን ይችላል። ውጤቱ እስኪጣራ ድረስ የመጀመሪያውን ዝርዝር ብቻ በመጠቀም እንደገና ይሞክሩ፤ የትዕዛዙን ዝርዝር አይቀይሩ።",
  "The order reference is missing.": "የትዕዛዝ ማጣቀሻ ቁጥሩ የለም።",
  "This device does not have the private tracking key. Use the original device or contact Cloud L with your order reference.": "ይህ መሣሪያ የግል የክትትል ቁልፉን አልያዘም። የመጀመሪያውን መሣሪያ ይጠቀሙ ወይም የትዕዛዝ ማጣቀሻ ቁጥርዎን ይዘው Cloud L ያነጋግሩ።",
  "The private tracking key does not match this order.": "የግል የክትትል ቁልፉ ከዚህ ትዕዛዝ ጋር አይዛመድም።",
  "Order tracking is temporarily unavailable.": "የትዕዛዝ ክትትል ለጊዜው አይገኝም።",
  "The current menu could not be loaded.": "የአሁኑን ምናሌ መጫን አልተቻለም።",
  "We could not submit that payment reference.": "የክፍያ ማረጋገጫ ቁጥሩን መላክ አልተቻለም።",
  "We could not update your preferences.": "ምርጫዎችዎን ማዘመን አልተቻለም።",
  "We could not save your feedback.": "አስተያየትዎን ማስቀመጥ አልተቻለም።",
  "Your order could not be updated.": "ትዕዛዝዎን ማዘመን አልተቻለም።",
  "Choose between 1 and 30 menu items, with no more than 10 portions of each.": "ከ1 እስከ 30 የምናሌ እቃዎችን ይምረጡ፤ ከእያንዳንዱ ከ10 ክፍል በላይ አይምረጡ።",
  "No changes were needed. Your request is still awaiting Cloud L staff confirmation.": "ለውጥ አያስፈልግም። ጥያቄዎ አሁንም የ Cloud L ሰራተኞችን ማረጋገጫ እየጠበቀ ነው።",
  "Your changes were saved. Cloud L will confirm availability and the final amount.": "ለውጦችዎ ተቀምጠዋል። Cloud L የምግብ መገኘትንና የመጨረሻውን ድምር ያረጋግጣል።",
  "Reference received. Cloud L staff will verify the transfer manually.": "ማረጋገጫ ቁጥሩ ደርሷል። የ Cloud L ሰራተኞች ዝውውሩን በእጅ ያረጋግጣሉ።",
  "Your SMS preferences have been updated.": "የSMS ምርጫዎችዎ ተዘምነዋል።",
  "Thank you. Your feedback helps Cloud L improve.": "እናመሰግናለን። አስተያየትዎ Cloud L እንዲሻሻል ይረዳል።",
  "Please wait a moment before trying again.": "እባክዎ እንደገና ከመሞከርዎ በፊት ትንሽ ይጠብቁ።",
  "Enter your name and an Ethiopian mobile number, such as +251 9… .": "ስምዎንና እንደ +251 9… ያለ ትክክለኛ የኢትዮጵያ ሞባይል ቁጥር ያስገቡ።",
  "Choose a valid reservation date and time.": "ትክክለኛ የቀጠሮ ቀንና ሰዓት ይምረጡ።",
  "Choose a party size between 1 and 20 guests.": "ከ1 እስከ 20 ያሉ የእንግዶች ብዛት ይምረጡ።",
  "Reservations must be requested at least 30 minutes ahead and no more than 60 days in advance.": "የጠረጴዛ ጥያቄ ቢያንስ ከ30 ደቂቃ በፊትና ከ60 ቀን በላይ ሳይሆን መቅረብ አለበት።",
  "Cloud L accepts table requests between 7:00 a.m. and 9:00 p.m. Addis Ababa time.": "Cloud L በአዲስ አበባ ሰዓት ከጠዋቱ 1:00 እስከ ምሽቱ 3:00 ድረስ የጠረጴዛ ጥያቄዎችን ይቀበላል።",
  "We could not save your table request. Please try again or call Cloud L.": "የጠረጴዛ ጥያቄዎን ማስቀመጥ አልተቻለም። እንደገና ይሞክሩ ወይም Cloud L ይደውሉ።",
  "Could not connect to Cloud L. Check your connection and try again.": "ከ Cloud L ጋር መገናኘት አልተቻለም። የኢንተርኔት ግንኙነትዎን ይፈትሹና እንደገና ይሞክሩ።",
  "Cloud L returned an unreadable response.": "ከ Cloud L የተቀበልነውን ምላሽ ማንበብ አልተቻለም።",
};

export function localizedMessage(value: string, language: CustomerLanguage) {
  return language === "am" ? MESSAGE_TRANSLATIONS[value] ?? value : value;
}

export function localizedStatus(value: string, language: CustomerLanguage) {
  const known = STATUS_LABELS[value];
  if (known) return known[language === "am" ? 1 : 0];
  return value.replace(/_/g, " ");
}
