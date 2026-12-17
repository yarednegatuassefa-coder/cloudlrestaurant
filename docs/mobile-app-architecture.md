# Cloud L Customer Mobile App — Architecture

**Status:** foundation decision
**Platforms:** Android and iOS
**Product:** customer ordering app only
**Repository:** `yarednegatuassefa-coder/cloudlrestaurant`
**Backend authority:** existing Cloud L production APIs and PostgreSQL database
**Mobile framework:** Expo + React Native + TypeScript

## 1. Architecture decision

Build a real native application in `apps/mobile/` using Expo and React Native. Do not ship a WebView wrapper of the existing website.

The mobile app is a separate customer client. It shares the existing backend, database, authoritative menu catalogue, pricing, availability, delivery rules, order lifecycle, and payment records. The existing website and staff dashboard remain intact.

Production API origin: `https://www.cloudlrestaurant.com`.

The mobile client must never connect directly to PostgreSQL or contain database credentials, staff credentials, payment secrets, or server-side tokens.

## 2. Existing backend capabilities confirmed in repository

- `POST /api/orders` supports order creation and actions including tracking, editing, payment-reference submission, feedback, and notification preferences.
- `GET /api/menu-availability` returns sold-out menu item IDs.
- `GET /api/payment-methods` returns enabled payment method IDs, labels, and types.
- The authoritative price and item identity catalogue is `api/_catalog.json`, imported by the server through `lib/catalogue.mjs`.
- Order creation validates item IDs and quantities on the server, recalculates the subtotal from the authoritative catalogue, validates Ethiopian phone numbers, validates fulfillment and delivery data, and uses a tracking token plus idempotency fingerprint.
- Private order tracking uses the unguessable 43-character tracking token; a public reference alone must never grant access. The tracking response now uses an explicit customer-facing field allowlist rather than spreading the database row, excluding customer contact details, delivery address/coordinates, internal notes, and table metadata.
- The existing web app is a React/Vite PWA and includes guest checkout, pickup/delivery/dine-in, order tracking, reorder/edit flows, and staff operations.

## 3. Required backend work before native checkout

1. Implemented on this branch: public, read-only `GET /api/menu` returns the authoritative catalogue with customer-safe fields and ETB prices. Do not duplicate prices in mobile source code.
2. Confirm and document the full request/response contract for `POST /api/orders` actions used by the customer app, especially `create` and `track`.
3. Confirm payment-method snapshots and the customer-visible payment instructions returned by tracking after staff confirmation.
4. Ensure origin validation does not block legitimate native app requests that have no browser Origin header; retain rate limits, request validation, and server-side price/availability checks.
5. Add API contract tests for the mobile-facing response shapes. Never weaken order validation to make the mobile client work.

## 4. Mobile application structure

Proposed structure:

- `apps/mobile/app/` — Expo Router screens and navigation
- `apps/mobile/src/api/` — typed Cloud L API client
- `apps/mobile/src/features/menu/` — catalogue, search, categories, availability
- `apps/mobile/src/features/cart/` — cart and quantity controls
- `apps/mobile/src/features/checkout/` — guest details and fulfillment
- `apps/mobile/src/features/orders/` — confirmation and private tracking
- `apps/mobile/src/features/account/` — optional local preferences and saved details
- `apps/mobile/src/theme/` — Cloud L design tokens
- `apps/mobile/assets/` — approved app icon, splash, and local assets

Use a typed API client with a single production API base URL. Persist only non-sensitive cart/preferences locally. Store private tracking tokens in platform secure storage; never log tokens or include them in analytics.

## 5. First-release customer journey

1. Home: Cloud L identity, featured dishes, clear Order Now action.
2. Menu: English and Amharic names, server-sourced ETB prices, category/search filters, availability.
3. Item/cart: quantity controls, clear subtotal, persisted cart.
4. Checkout: guest name and Ethiopian phone number; pickup, delivery, or dine-in; collect only fulfillment-relevant details.
5. Payment: display only methods enabled by the backend. Do not claim a transfer or payment is complete merely because the customer selected a method or submitted a reference.
6. Confirmation: show the order reference and private tracking link/token only after the backend confirms durable order creation.
7. Tracking: fetch the order using the private token and show customer-safe status, confirmed amount, payment instructions when authorized by the order state, and relevant next actions.

No account registration is required for first release. No orders or payment requests may be queued while offline. The menu may have a clearly marked cached/offline read-only state.

## 6. Payment and operational safeguards

The reviewed repository documents manual payment methods and staff-controlled confirmation. It does not establish a verified automated ArifPay mobile checkout flow. The app must initially reflect the actual methods and states returned by the production backend.

Do not add an ArifPay checkout UI, mark payments paid, or move orders into preparation based only on a client-side event. Any future gateway integration requires server-side initiation, verified provider callbacks/signatures, idempotent reconciliation, and tests before release.

## 7. Delivery sequence

- **Phase 0 — backend contract:** menu endpoint, mobile API contract, CORS/origin behavior, payment/tracking contract, tests.
- **Phase 1 — native foundation:** Expo app, Android/iOS identifiers, navigation, theme, app icon/splash, API client, error/loading/offline states.
- **Phase 2 — ordering:** menu, availability, cart, guest checkout, order submission, confirmation. The first native checkout slice is now implemented on `mobile-app-foundation`: it reads the existing payment methods, collects guest details and fulfillment, submits the existing `create` action, and displays the returned reference only after a successful server response. It uses a native cryptographic 43-character token, persists retry identity and the private tracking token in SecureStore, and never marks payment as paid. Delivery initially accepts a written address; map pin selection is deferred.
- **Phase 3 — post-order:** an initial private tracking screen and manual payment-reference submission are now implemented against the existing `track` and `payment-reference` actions. Remaining work includes full lifecycle polish, reorder, SMS preference management, and push notification opt-in.
- **Phase 4 — release:** physical-device QA, accessibility, performance, store metadata/privacy disclosures, signed Android/iOS builds, staged rollout.

## 8. Release gates

- Server remains the only authority for price, availability, delivery fee, payment state, and order state.
- Duplicate taps/retries cannot create duplicate orders.
- Tracking token is securely stored and never exposed in logs or analytics.
- No private customer data is cached in public/offline caches.
- Test on real Android and iOS devices, including weak and interrupted connectivity.
- Do not publish until the legal app publisher, Google Play account, Apple Developer account, bundle identifier, privacy disclosures, and support contacts are confirmed.
