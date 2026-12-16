import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as SecureStore from "expo-secure-store";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { getMenu, getMenuAvailability, type MenuItem } from "../src/api/cloudl";
import { useCustomerLanguage } from "../src/i18n";

type Language = "en" | "am";
type Cart = Record<string, number>;
type MenuCategory = "all" | "Non-fasting" | "Fasting" | "American" | "Drinks";

function categoryForItem(item: MenuItem): Exclude<MenuCategory, "all"> {
  if (item.category) return item.category;
  if (item.id.startsWith("food-non-fasting-")) return "Non-fasting";
  if (item.id.startsWith("food-fasting-")) return "Fasting";
  if (item.id.startsWith("food-american-")) return "American";
  return "Drinks";
}

const COPY = {
  en: {
    tagline: "GOOD FOOD. GOOD MOMENTS.", eyebrow: "FRESHLY MADE AT CLOUD L",
    headline: "A good meal starts here.",
    hero: "Discover Ethiopian favourites and everyday classics. Made fresh, ordered simply.",
    menu: "Explore the menu", menuSub: (count: number) => `${count} choices · prices in ETB`,
    refresh: "Refresh", search: "Search dishes and drinks",
    liveUnavailable: "{copy.liveUnavailable}",
    loading: "{copy.loading}", retry: "{copy.retry}",
    empty: "No dishes found", emptyHint: "Try another search or category.", clear: "Clear filters",
    soldOut: "Currently unavailable", add: "Add", items: "items", item: "item",
    review: "Review basket", secure: "Secure checkout", reserve: "Reserve a table", orders: "Orders", all: "All",
    categories: { "Non-fasting": "Non-fasting", Fasting: "Fasting", American: "American", Drinks: "Drinks" } as Record<Exclude<MenuCategory, "all">, string>,
  },
  am: {
    tagline: "ጥሩ ምግብ። ጥሩ ጊዜ።", eyebrow: "በ CLOUD L ትኩስ የተዘጋጀ",
    headline: "ጥሩ ምግብ እዚህ ይጀምራል።",
    hero: "የሚወዷቸውን የኢትዮጵያ ምግቦችና ሌሎች ምርጫዎች ይመርጡ።",
    menu: "ምናሌውን ይመልከቱ", menuSub: (count: number) => `${count} ምርጫዎች · ዋጋ በብር`,
    refresh: "አድስ", search: "ምግብና መጠጥ ይፈልጉ",
    liveUnavailable: "የአሁኑ መገኘት መረጃ አልተገኘም። ከመጨመርዎ በፊት ያድሱ።",
    loading: "የ Cloud L ምናሌ በመጫን ላይ…", retry: "እንደገና ይሞክሩ",
    empty: "ምግብ አልተገኘም", emptyHint: "ሌላ ፍለጋ ወይም ምድብ ይምረጡ።", clear: "ማጣሪያዎችን አጽዳ",
    soldOut: "በአሁኑ ጊዜ የለም", add: "ጨምር", items: "እቃዎች", item: "እቃ",
    review: "ቅርጫትዎን ይመልከቱ", secure: "ደህንነቱ የተጠበቀ ክፍያ", reserve: "ጠረጴዛ ይያዙ", orders: "ትዕዛዞች", all: "ሁሉም",
    categories: { "Non-fasting": "የፍስክ", Fasting: "የጾም", American: "አሜሪካን", Drinks: "መጠጦች" } as Record<Exclude<MenuCategory, "all">, string>,
  },
};

const formatEtb = (amount: number) => `${amount.toLocaleString("en-US")} ETB`;
const CLEAR_CART_KEY = "cloudl.cart.clear-on-focus";
const CART_KEY = "cloudl.cart.v1";

function parseStoredCart(raw: string | null): Cart {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const result: Cart = {};
    for (const [id, quantity] of Object.entries(value)) {
      if (typeof id === "string" && Number.isInteger(quantity) && Number(quantity) >= 1 && Number(quantity) <= 10) {
        result[id] = Number(quantity);
        if (Object.keys(result).length >= 30) break;
      }
    }
    return result;
  } catch { return {}; }
}

export default function HomeScreen() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [soldOutIds, setSoldOutIds] = useState<string[]>([]);
  const [availabilityReady, setAvailabilityReady] = useState(false);
  const { language, setLanguage } = useCustomerLanguage();
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory>("all");
  const routeParams = useLocalSearchParams<{ reorder?: string }>();
  const consumedReorder = useRef("");
  const [cart, setCart] = useState<Cart>({});
  const [cartReady, setCartReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const copy = COPY[language];

  const loadMenu = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    setAvailabilityReady(false);

    const [menuResult, availabilityResult] = await Promise.allSettled([
      getMenu(),
      getMenuAvailability(),
    ]);

    if (menuResult.status === "fulfilled") {
      setItems(menuResult.value.items);
    } else {
      setError(menuResult.reason instanceof Error ? menuResult.reason.message : "Menu is temporarily unavailable.");
    }

    if (availabilityResult.status === "fulfilled") {
      setSoldOutIds(availabilityResult.value.soldOutItemIds);
      setAvailabilityReady(true);
    } else {
      setAvailabilityReady(false);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

useFocusEffect(useCallback(() => {
    let active = true;
    const restoreCart = async () => {
      try {
        const clearFlag = await SecureStore.getItemAsync(CLEAR_CART_KEY);
        if (clearFlag === "1") {
          await SecureStore.deleteItemAsync(CART_KEY);
          await SecureStore.deleteItemAsync(CLEAR_CART_KEY);
          if (active) setCart({});
        } else {
          const savedCart = await SecureStore.getItemAsync(CART_KEY);
          if (active) setCart(parseStoredCart(savedCart));
        }
      } catch { /* Keep the in-memory cart usable if local storage is unavailable. */ }
      finally { if (active) setCartReady(true); }
    };
    void restoreCart();
    return () => { active = false; };
  }, []));

  useEffect(() => {
    if (!cartReady) return;
    void SecureStore.setItemAsync(CART_KEY, JSON.stringify(cart)).catch(() => undefined);
  }, [cart, cartReady]);

  useEffect(() => {
    const raw = routeParams.reorder;
    if (typeof raw !== "string" || !raw) {
      consumedReorder.current = "";
      return;
    }
    if (!cartReady || !availabilityReady || !items.length || consumedReorder.current === raw) return;
    consumedReorder.current = raw;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error("Invalid saved order.");
      const known = new Map(items.map((item) => [item.id, item]));
      const next: Cart = {};
      let unavailable = 0;
      for (const line of parsed.slice(0, 30)) {
        if (!line || typeof line !== "object" || typeof line.id !== "string" || !Number.isInteger(line.quantity)) continue;
        const item = known.get(line.id);
        if (!item || line.quantity < 1 || line.quantity > 10 || soldOutIds.includes(line.id)) {
          unavailable += 1;
          continue;
        }
        next[line.id] = Math.min(10, (next[line.id] ?? 0) + line.quantity);
      }
      if (!Object.keys(next).length) {
        Alert.alert("Items unavailable", "None of the previous order's items are currently available. Refresh the menu and try again.");
        return;
      }
      setCart(next);
      void SecureStore.setItemAsync(CART_KEY, JSON.stringify(next)).catch(() => undefined);
      if (unavailable) Alert.alert("Basket restored", `${unavailable} item(s) were skipped because they are no longer available.`);
      else Alert.alert("Basket restored", "Your previous items are ready. Review current prices and availability before checkout.");
    } catch {
      Alert.alert("Could not restore basket", "The previous order could not be read. Please add items from the menu.");
    }
  }, [routeParams.reorder, cartReady, availabilityReady, items, soldOutIds]);

  const visibleItems = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return items.filter((item) => {
      const matchesCategory = selectedCategory === "all" || categoryForItem(item) === selectedCategory;
      const matchesQuery = !needle || item.name.toLocaleLowerCase().includes(needle) || item.nameAmharic.includes(needle);
      return matchesCategory && matchesQuery;
    });
  }, [items, query, selectedCategory]);

  const cartCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const cartSubtotal = items.reduce((sum, item) => sum + item.priceEtb * (cart[item.id] ?? 0), 0);

  const addItem = (item: MenuItem) => {
    if (!availabilityReady || soldOutIds.includes(item.id)) return;
    setCart((current) => {
      const quantity = current[item.id] ?? 0;
      if (quantity >= 10) return current;
      return { ...current, [item.id]: quantity + 1 };
    });
  };

  const removeItem = (item: MenuItem) => {
    setCart((current) => {
      const quantity = current[item.id] ?? 0;
      if (quantity <= 1) {
        const next = { ...current };
        delete next[item.id];
        return next;
      }
      return { ...current, [item.id]: quantity - 1 };
    });
  };

  const renderItem = ({ item }: { item: MenuItem }) => {
    const quantity = cart[item.id] ?? 0;
    const soldOut = soldOutIds.includes(item.id);
    const name = language === "am" ? item.nameAmharic : item.name;
    const category = categoryForItem(item);
    const categoryName = language === "am" ? (item.categoryAmharic || copy.categories[category]) : copy.categories[category];
    const imageFallback = category === "Drinks" ? "🥤" : category === "American" ? "🍕" : "🍲";
    return (
      <View style={styles.menuCard}>
        <View style={styles.imageFrame}>
          <Text style={styles.imageFallback}>{imageFallback}</Text>
          {item.imageUrl ? <Image accessibilityLabel={`${item.name} food photograph`} source={{ uri: item.imageUrl }} resizeMode="cover" style={styles.menuImage} /> : null}
        </View>
        <View style={styles.menuCopy}>
          <View style={styles.itemMeta}>
            <Text style={styles.categoryBadge}>{categoryName}</Text>
            {item.size ? <Text style={styles.itemSize}>{item.size}</Text> : null}
          </View>
          <Text style={styles.itemName}>{name}</Text>
          {language === "am" && <Text style={styles.itemSubName}>{item.name}</Text>}
          <Text style={styles.itemPrice}>{formatEtb(item.priceEtb)}</Text>
          {soldOut ? <Text style={styles.soldOut}>{copy.soldOut}</Text> : null}
        </View>
        <View style={styles.quantityControls}>
          {quantity > 0 ? (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove one ${item.name}`} style={styles.quantityButton} onPress={() => removeItem(item)}>
                <Text style={styles.quantityButtonText}>−</Text>
              </Pressable>
              <Text style={styles.quantity}>{quantity}</Text>
            </>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add ${item.name} to basket`}
            disabled={!cartReady || !availabilityReady || soldOut || quantity >= 10}
            style={[styles.addButton, (!cartReady || !availabilityReady || soldOut || quantity >= 10) && styles.disabledButton]}
            onPress={() => addItem(item)}
          >
            <Text style={styles.addButtonText}>{quantity > 0 ? "+" : copy.add}</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.page}>
        <View style={styles.topBar}>
          <View style={styles.brandLockup}>
            <View style={styles.brandMark}><Text style={styles.brandMarkText}>C</Text></View>
            <View>
              <Text style={styles.wordmark}>CLOUD L</Text>
              <Text style={styles.tagline}>{copy.tagline}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable accessibilityRole="button" onPress={() => router.push("/orders")} style={styles.ordersButton}>
              <Text style={styles.ordersButtonText}>{copy.orders}</Text>
            </Pressable>
            <View style={styles.languageSwitch}>
              <Pressable accessibilityRole="button" onPress={() => setLanguage("en")} style={[styles.languageOption, language === "en" && styles.languageActive]}>
                <Text style={[styles.languageText, language === "en" && styles.languageTextActive]}>EN</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setLanguage("am")} style={[styles.languageOption, language === "am" && styles.languageActive]}>
                <Text style={[styles.languageText, language === "am" && styles.languageTextActive]}>አማ</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroOrbOne} />
          <View style={styles.heroOrbTwo} />
          <Text style={styles.eyebrow}>{copy.eyebrow}</Text>
          <Text style={styles.headline}>{copy.headline}</Text>
          <Text style={styles.heroText}>{copy.hero}</Text>
          <View style={styles.heroFoot}><View style={styles.heroDot} /><Text style={styles.heroFootText}>{language === "am" ? "በቀጥታ ከ CLOUD L ይዘዙ" : "ORDER DIRECTLY FROM CLOUD L"}</Text></View>
        </View>

        <Pressable accessibilityRole="button" onPress={() => router.push("/reservation")} style={styles.reserveBanner}>
          <View style={styles.reserveIcon}><Text style={styles.reserveIconText}>⌁</Text></View>
          <View style={styles.reserveCopy}>
            <Text style={styles.reserveTitle}>{copy.reserve}</Text>
            <Text style={styles.reserveSubtitle}>{language === "am" ? "ለጉብኝትዎ የጠረጴዛ ጥያቄ ይላኩ" : "Plan your visit with a table request"}</Text>
          </View>
          <Text style={styles.reserveArrow}>›</Text>
        </Pressable>

        <View style={styles.menuHeader}>
          <View>
            <Text style={styles.sectionTitle}>{copy.menu}</Text>
            <Text style={styles.sectionSubtitle}>{copy.menuSub(items.length)}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => void loadMenu(true)} style={styles.refreshButton}>
            <Text style={styles.refreshText}>{refreshing ? "…" : copy.refresh}</Text>
          </Pressable>
        </View>

        <TextInput
          accessibilityLabel="Search the menu"
          placeholder={copy.search}
          placeholderTextColor="#8B938C"
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
          autoCapitalize="none"
          returnKeyType="search"
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
          {(["all", "Non-fasting", "Fasting", "American", "Drinks"] as MenuCategory[]).map((category) => {
            const active = selectedCategory === category;
            const labels = { all: copy.all, ...copy.categories };
            return (
              <Pressable key={category} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setSelectedCategory(category)} style={[styles.categoryChip, active && styles.categoryChipActive]}>
                <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{labels[category]}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {!availabilityReady && !loading && !error ? (
          <Text style={styles.availabilityNotice}>Live availability is unavailable. Refresh before adding items.</Text>
        ) : null}

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator color="#0B3D2E" size="large" />
            <Text style={styles.stateText}>Loading the Cloud L menu…</Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable accessibilityRole="button" style={styles.retryButton} onPress={() => void loadMenu()}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={visibleItems}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            refreshing={refreshing}
            onRefresh={() => void loadMenu(true)}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>⌕</Text>
                <Text style={styles.emptyTitle}>{copy.empty}</Text>
                <Text style={styles.stateText}>{copy.emptyHint}</Text>
                <Pressable accessibilityRole="button" onPress={() => { setQuery(""); setSelectedCategory("all"); }} style={styles.clearFilters}>
                  <Text style={styles.clearFiltersText}>{copy.clear}</Text>
                </Pressable>
              </View>
            }
          />
        )}

        {cartCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Review basket with ${cartCount} items`}
            onPress={() => router.push({
              pathname: "/checkout",
              params: { cart: JSON.stringify(Object.entries(cart).map(([id, quantity]) => ({ id, quantity }))) },
            })}
            style={styles.cartBar}
          >
            <View>
              <Text style={styles.cartCount}>{cartCount} {language === "am" ? copy.items : cartCount === 1 ? copy.item : copy.items}</Text>
              <Text style={styles.cartTotal}>{formatEtb(cartSubtotal)}</Text>
            </View>
            <View style={styles.cartContinue}>
              <Text style={styles.cartContinueText}>{copy.review}  →</Text>
              <Text style={styles.cartContinueSub}>{copy.secure}</Text>
            </View>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#0B3D2E" },
  page: { flex: 1, backgroundColor: "#F6F4EE", paddingHorizontal: 20 },
  topBar: { minHeight: 78, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brandLockup: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#0B3D2E", alignItems: "center", justifyContent: "center" },
  brandMarkText: { color: "#FFFFFF", fontSize: 25, fontWeight: "900", fontStyle: "italic" },
  wordmark: { color: "#0B3D2E", fontSize: 22, fontWeight: "900", letterSpacing: 2.1 },
  tagline: { color: "#718078", fontSize: 8, fontWeight: "700", letterSpacing: 1.5, marginTop: 3 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 7 },
  ordersButton: { paddingHorizontal: 9, paddingVertical: 9, borderRadius: 15, backgroundColor: "#EAF0E9" },
  ordersButtonText: { color: "#0B3D2E", fontSize: 9, fontWeight: "900" },
  languageSwitch: { flexDirection: "row", backgroundColor: "#E9EAE3", borderRadius: 20, padding: 3 },
  languageOption: { minWidth: 40, paddingVertical: 8, alignItems: "center", borderRadius: 16 },
  languageActive: { backgroundColor: "#0B3D2E" },
  languageText: { color: "#52635A", fontSize: 11, fontWeight: "700" },
  languageTextActive: { color: "#FFFFFF" },
  hero: { backgroundColor: "#0B3D2E", borderRadius: 24, padding: 23, marginTop: 7, marginBottom: 24, overflow: "hidden", minHeight: 194, justifyContent: "center" },
  heroOrbOne: { position: "absolute", width: 190, height: 190, borderRadius: 95, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", right: -65, top: -70 },
  heroOrbTwo: { position: "absolute", width: 125, height: 125, borderRadius: 63, backgroundColor: "rgba(255,255,255,0.045)", right: -18, bottom: -65 },
  eyebrow: { color: "#B8D0C1", fontSize: 9, fontWeight: "800", letterSpacing: 1.7 },
  headline: { color: "#FFFFFF", fontSize: 27, lineHeight: 33, fontWeight: "800", marginTop: 12, maxWidth: 280 },
  heroText: { color: "#D9E6DE", fontSize: 13, lineHeight: 19, marginTop: 8, maxWidth: 300 },
  heroFoot: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 18 },
  heroDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#D9B66F" },
  heroFootText: { color: "#D9B66F", fontSize: 8, fontWeight: "900", letterSpacing: 1.3 },
  reserveBanner: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 13, paddingVertical: 10, marginBottom: 22, backgroundColor: "#EAF0E9", borderRadius: 16, borderWidth: 1, borderColor: "#DCE6DC" },
  reserveIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: "#D8E5D9", alignItems: "center", justifyContent: "center" },
  reserveIconText: { color: "#0B3D2E", fontSize: 23, fontWeight: "700" },
  reserveCopy: { flex: 1, gap: 3 },
  reserveTitle: { color: "#153B2B", fontSize: 12, fontWeight: "900" },
  reserveSubtitle: { color: "#66766B", fontSize: 9, lineHeight: 13 },
  reserveArrow: { color: "#0B3D2E", fontSize: 25, fontWeight: "500" },
  menuHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 13 },
  sectionTitle: { color: "#172B22", fontSize: 23, fontWeight: "800" },
  sectionSubtitle: { color: "#77837B", fontSize: 11, marginTop: 3 },
  refreshButton: { paddingVertical: 8, paddingHorizontal: 13, borderWidth: 1, borderColor: "#CBD3CC", borderRadius: 16 },
  refreshText: { color: "#0B3D2E", fontSize: 11, fontWeight: "700" },
  searchInput: { height: 46, borderRadius: 13, borderWidth: 1, borderColor: "#DDE1DA", backgroundColor: "#FFFFFF", paddingHorizontal: 14, color: "#172B22", marginBottom: 10, fontSize: 13 },
  categoryRow: { gap: 8, paddingBottom: 12 },
  categoryChip: { minHeight: 34, borderRadius: 18, borderWidth: 1, borderColor: "#D6DDD6", backgroundColor: "#FFFFFF", paddingHorizontal: 14, justifyContent: "center" },
  categoryChipActive: { backgroundColor: "#0B3D2E", borderColor: "#0B3D2E" },
  categoryText: { color: "#52635A", fontSize: 10, fontWeight: "700" },
  categoryTextActive: { color: "#FFFFFF" },
  availabilityNotice: { color: "#855D21", fontSize: 11, marginBottom: 8 },
  listContent: { paddingBottom: 116 },
  menuCard: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 15, marginBottom: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderColor: "#E9ECE6", shadowColor: "#163B2A", shadowOpacity: 0.035, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  imageFrame: { width: 78, height: 78, borderRadius: 15, backgroundColor: "#EAF0E9", alignItems: "center", justifyContent: "center", overflow: "hidden", marginRight: 12 },
  imageFallback: { fontSize: 27 },
  menuImage: { position: "absolute", width: "100%", height: "100%" },
  menuCopy: { flex: 1, paddingRight: 8, gap: 4 },
  itemMeta: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 2 },
  categoryBadge: { color: "#557062", backgroundColor: "#EEF3EE", borderRadius: 10, overflow: "hidden", paddingHorizontal: 8, paddingVertical: 4, fontSize: 8, fontWeight: "800" },
  itemName: { color: "#1C2D24", fontSize: 14, fontWeight: "700" },
  itemSubName: { color: "#7B877F", fontSize: 11, marginTop: 3 },
  itemSize: { color: "#8A948D", fontSize: 10, marginTop: 3 },
  itemPrice: { color: "#0B3D2E", fontSize: 14, fontWeight: "900", marginTop: 3, letterSpacing: 0.1 },
  soldOut: { color: "#A04B3D", fontSize: 10, fontWeight: "700", marginTop: 5 },
  quantityControls: { flexDirection: "row", alignItems: "center", gap: 8 },
  quantityButton: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: "#BFCBC2", alignItems: "center", justifyContent: "center" },
  quantityButtonText: { color: "#0B3D2E", fontSize: 18, lineHeight: 21 },
  quantity: { color: "#1C2D24", minWidth: 14, textAlign: "center", fontWeight: "700", fontSize: 12 },
  addButton: { minWidth: 48, height: 34, borderRadius: 17, backgroundColor: "#0B3D2E", alignItems: "center", justifyContent: "center", paddingHorizontal: 11 },
  disabledButton: { backgroundColor: "#A9B3AC" },
  addButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  emptyState: { minHeight: 210, alignItems: "center", justifyContent: "center", gap: 8, padding: 22 },
  emptyIcon: { color: "#9AA89D", fontSize: 40, fontWeight: "300" },
  emptyTitle: { color: "#263A2E", fontSize: 16, fontWeight: "800" },
  clearFilters: { backgroundColor: "#E8EFE9", borderRadius: 18, paddingHorizontal: 16, paddingVertical: 9, marginTop: 7 },
  clearFiltersText: { color: "#0B3D2E", fontSize: 11, fontWeight: "800" },
  centerState: { flex: 1, minHeight: 180, justifyContent: "center", alignItems: "center", gap: 12, padding: 20 },
  stateText: { color: "#7A867E", textAlign: "center", fontSize: 12 },
  errorText: { color: "#9D4035", textAlign: "center", fontSize: 13, lineHeight: 20 },
  retryButton: { backgroundColor: "#0B3D2E", paddingHorizontal: 18, paddingVertical: 10, borderRadius: 18 },
  retryText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  cartBar: { position: "absolute", left: 20, right: 20, bottom: 12, backgroundColor: "#102F25", borderRadius: 18, paddingVertical: 14, paddingHorizontal: 17, flexDirection: "row", alignItems: "center", justifyContent: "space-between", elevation: 5 },
  cartCount: { color: "#D7E5DB", fontSize: 10, fontWeight: "700" },
  cartTotal: { color: "#FFFFFF", fontSize: 17, fontWeight: "800", marginTop: 3 },
  cartContinue: { alignItems: "flex-end" },
  cartContinueText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  cartContinueSub: { color: "#B8C8BE", fontSize: 9, marginTop: 3 },
});
