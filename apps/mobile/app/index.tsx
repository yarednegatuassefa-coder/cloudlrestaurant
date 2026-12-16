import { useCallback, useEffect, useMemo, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import * as SecureStore from "expo-secure-store";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { getMenu, getMenuAvailability, type MenuItem } from "../src/api/cloudl";

type Language = "en" | "am";
type Cart = Record<string, number>;
type MenuCategory = "all" | "Non-fasting" | "Fasting" | "American" | "Drinks";

function categoryForItem(item: MenuItem): Exclude<MenuCategory, "all"> {
  if (item.id.startsWith("food-non-fasting-")) return "Non-fasting";
  if (item.id.startsWith("food-fasting-")) return "Fasting";
  if (item.id.startsWith("food-american-")) return "American";
  return "Drinks";
}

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
  const [language, setLanguage] = useState<Language>("en");
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory>("all");
  const [cart, setCart] = useState<Cart>({});
  const [cartReady, setCartReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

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
    return (
      <View style={styles.menuCard}>
        <View style={styles.menuCopy}>
          <Text style={styles.itemName}>{name}</Text>
          {language === "am" && <Text style={styles.itemSubName}>{item.name}</Text>}
          {item.size ? <Text style={styles.itemSize}>{item.size}</Text> : null}
          <Text style={styles.itemPrice}>{formatEtb(item.priceEtb)}</Text>
          {soldOut ? <Text style={styles.soldOut}>Currently unavailable</Text> : null}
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
            <Text style={styles.addButtonText}>{quantity > 0 ? "+" : "Add"}</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.page}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.wordmark}>CLOUD L</Text>
            <Text style={styles.tagline}>GOOD FOOD. GOOD MOMENTS.</Text>
          </View>
          <View style={styles.languageSwitch}>
            <Pressable accessibilityRole="button" onPress={() => setLanguage("en")} style={[styles.languageOption, language === "en" && styles.languageActive]}>
              <Text style={[styles.languageText, language === "en" && styles.languageTextActive]}>EN</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setLanguage("am")} style={[styles.languageOption, language === "am" && styles.languageActive]}>
              <Text style={[styles.languageText, language === "am" && styles.languageTextActive]}>አማ</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>MADE FRESH AT CLOUD L</Text>
          <Text style={styles.headline}>{language === "am" ? "የሚወዱትን ጣዕም ይምረጡ" : "A good meal starts here."}</Text>
          <Text style={styles.heroText}>{language === "am" ? "ምግብዎን ይምረጡ፤ ቀሪውን እኛ እናስተናግዳለን።" : "Explore the menu and order directly from Cloud L."}</Text>
        </View>

        <View style={styles.menuHeader}>
          <View>
            <Text style={styles.sectionTitle}>{language === "am" ? "ምናሌ" : "The menu"}</Text>
            <Text style={styles.sectionSubtitle}>{items.length} {language === "am" ? "ምርጫዎች" : "items · priced in ETB"}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => void loadMenu(true)} style={styles.refreshButton}>
            <Text style={styles.refreshText}>{refreshing ? "…" : "Refresh"}</Text>
          </Pressable>
        </View>

        <TextInput
          accessibilityLabel="Search the menu"
          placeholder={language === "am" ? "በምናሌው ውስጥ ይፈልጉ" : "Search dishes and drinks"}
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
            const labels = language === "am"
              ? { all: "ሁሉም", "Non-fasting": "የፍስክ", Fasting: "የጾም", American: "አሜሪካን", Drinks: "መጠጦች" }
              : { all: "All", "Non-fasting": "Non-fasting", Fasting: "Fasting", American: "American", Drinks: "Drinks" };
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
            ListEmptyComponent={<Text style={styles.stateText}>No menu items match that search.</Text>}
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
              <Text style={styles.cartCount}>{cartCount} {cartCount === 1 ? "item" : "items"}</Text>
              <Text style={styles.cartTotal}>{formatEtb(cartSubtotal)}</Text>
            </View>
            <View style={styles.cartContinue}>
              <Text style={styles.cartContinueText}>Review order  →</Text>
              <Text style={styles.cartContinueSub}>Checkout securely</Text>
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
  topBar: { minHeight: 76, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  wordmark: { color: "#0B3D2E", fontSize: 23, fontWeight: "900", letterSpacing: 2.4 },
  tagline: { color: "#718078", fontSize: 8, fontWeight: "700", letterSpacing: 1.5, marginTop: 3 },
  languageSwitch: { flexDirection: "row", backgroundColor: "#E9EAE3", borderRadius: 20, padding: 3 },
  languageOption: { minWidth: 40, paddingVertical: 8, alignItems: "center", borderRadius: 16 },
  languageActive: { backgroundColor: "#0B3D2E" },
  languageText: { color: "#52635A", fontSize: 11, fontWeight: "700" },
  languageTextActive: { color: "#FFFFFF" },
  hero: { backgroundColor: "#0B3D2E", borderRadius: 22, padding: 22, marginTop: 8, marginBottom: 25 },
  eyebrow: { color: "#B8D0C1", fontSize: 9, fontWeight: "800", letterSpacing: 1.7 },
  headline: { color: "#FFFFFF", fontSize: 27, lineHeight: 33, fontWeight: "800", marginTop: 12, maxWidth: 280 },
  heroText: { color: "#D9E6DE", fontSize: 13, lineHeight: 19, marginTop: 8 },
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
  listContent: { paddingBottom: 112 },
  menuCard: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 15, marginBottom: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderColor: "#EAEBE5" },
  menuCopy: { flex: 1, paddingRight: 12 },
  itemName: { color: "#1C2D24", fontSize: 14, fontWeight: "700" },
  itemSubName: { color: "#7B877F", fontSize: 11, marginTop: 3 },
  itemSize: { color: "#8A948D", fontSize: 10, marginTop: 3 },
  itemPrice: { color: "#0B3D2E", fontSize: 13, fontWeight: "800", marginTop: 7 },
  soldOut: { color: "#A04B3D", fontSize: 10, fontWeight: "700", marginTop: 5 },
  quantityControls: { flexDirection: "row", alignItems: "center", gap: 8 },
  quantityButton: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: "#BFCBC2", alignItems: "center", justifyContent: "center" },
  quantityButtonText: { color: "#0B3D2E", fontSize: 18, lineHeight: 21 },
  quantity: { color: "#1C2D24", minWidth: 14, textAlign: "center", fontWeight: "700", fontSize: 12 },
  addButton: { minWidth: 48, height: 34, borderRadius: 17, backgroundColor: "#0B3D2E", alignItems: "center", justifyContent: "center", paddingHorizontal: 11 },
  disabledButton: { backgroundColor: "#A9B3AC" },
  addButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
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
