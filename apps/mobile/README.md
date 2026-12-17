# Cloud L Customer App

Native Android and iOS customer application built with Expo SDK 58, React Native, TypeScript, and Expo Router.

## Local setup

```powershell
cd apps/mobile
npm install
npx expo install --check
npx expo start
```

Use Expo Go only if the installed client supports this SDK; otherwise create a development build. Run on a physical Android device for the first device test. iOS builds require macOS/Xcode or an EAS build environment.

## Current implementation

- Native Expo Router app shell.
- Cloud L green/cream visual foundation.
- English and Amharic menu labels.
- Live menu data from `GET https://www.cloudlrestaurant.com/api/menu`.
- Live availability from `GET /api/menu-availability`.
- Search, optimized Cloud L food and drink photography, item quantities, and a basket persisted securely on the device.
- Bilingual English/Amharic table-request flow with party size, requested local time, Ethiopian mobile-number validation, localized server errors, and optional transactional SMS updates. A request is explicitly not treated as a confirmed reservation.
- Private on-device order history and a completed-order reorder flow that rechecks current menu availability and prices.
- Guest checkout using the existing order-creation API, with pickup, map-pin plus written-address delivery, and dine-in options.
- Enabled payment-method retrieval; manual transfer instructions are shown only when returned by the private tracking API after the order reaches an eligible staff-controlled state.
- Cryptographically generated 43-character tracking tokens stored with Expo SecureStore, retry idempotency, private order tracking with automatic foreground refresh for active orders, and manual payment-reference submission.
- Adding items and submitting checkout are blocked when live availability cannot be verified.
- Delivery checkout includes an OpenStreetMap pin picker; coordinates are sent through the existing server-side delivery-zone validation. Written address, landmark and directions remain required.
- Customers can explicitly opt in to order-status push notifications. Device tokens are registered only against the order private tracking token, and staff status transitions send Expo push messages when a token is active.

## External setup and remaining push release gates

- The Cloud L publisher must link the app to its Expo/EAS project (`npx eas-cli init`) before push-token registration can work.
- Android push delivery requires Firebase Cloud Messaging credentials configured in the Cloud L EAS project. iOS requires the Cloud L Apple push credentials.
- The app requests notification permission only after an order is successfully created and only when the customer explicitly opted in. If EAS project configuration or device permission is missing, the order still succeeds and push registration is skipped.
- Push sending is best-effort through Expo Push Service; delivery receipts/retry queue and customer-facing push opt-out controls are not yet implemented.
- Map tiles require an internet connection. OpenStreetMap attribution is shown by the map provider. Device GPS auto-centering is not included; customers place and adjust the pin manually.
- Offline order submission (not planned).
- Transactional SMS remains dependent on the configured provider and customer consent.
- ArifPay (merchant approval and official integration details are still pending).

Do not represent the basket as a placed order. The app displays a request receipt only after the existing API confirms durable order creation; Cloud L staff still control order acceptance, final delivery fee, and payment verification.

## Release identity

The Android package and iOS bundle identifier in `app.json` are provisional. Confirm the legal publisher, store-account ownership, and final identifiers before creating production store builds.


## Android physical-device preview build

This repository now includes an EAS preview profile that produces an installable Android APK. The first build must be initialized under the Cloud L publisher's own Expo account.

1. Open the Cloud L repository in GitHub Codespaces from a browser. This workflow can be completed from a tablet; a local Windows or macOS computer is not required.
2. In the Codespaces terminal, run:

   ```bash
   git switch mobile-app-foundation
   cd apps/mobile
   npm install
   ```

3. Sign in to the Expo account that Cloud L controls and link this app to that account:

   ```bash
   npx eas-cli login
   npx eas-cli init
   ```

   Complete the prompts using the Cloud L publisher's Expo account. This writes the EAS project ID into the Expo app configuration. Do not use a personal account belonging to an unrelated developer as the long-term publisher.

4. Start an internal Android APK build:

   ```bash
   npx eas-cli build --platform android --profile preview
   ```

5. When EAS finishes, open its build link on the Android device, download the APK, and install it. Android may ask you to allow installation from that browser; only enable it for the trusted EAS download source, then turn it off again if desired.

The APK will use the production Cloud L API. It is an internal preview, not a Play Store release. It is not a sandbox backend.

## Physical-device acceptance test

Before submitting any order, verify:
- App launches and remains usable after closing/reopening.
- Menu, ETB prices, English/Amharic labels, search, and item availability load correctly.
- Basket quantities and subtotal update correctly.
- Checkout blocks missing name, invalid Ethiopian phone, missing delivery address, and unavailable items.
- Payment methods shown match the live backend.
- Back navigation and interrupted network behavior do not silently create duplicate orders.

**Real-order warning:** successful checkout creates a real order in Cloud L's production system. Only place a test order after coordinating with restaurant staff and agreeing on a clearly identifiable test order. Do not submit a transfer reference or treat a test payment as paid. Confirm that staff can see the order and that private tracking works with the tracking token retained by the app.

Record the Android model/version, app build number, test result, and screenshots for any failure. Redact customer phone numbers, addresses, and private tracking tokens before sharing screenshots.

## Store-build profiles

- Android internal APK: `npx eas-cli build --platform android --profile preview`
- Android Play Store AAB: `npx eas-cli build --platform android --profile production`
- iOS App Store build: `npx eas-cli build --platform ios --profile production`

The Android package and iOS bundle identifier remain provisional. Confirm the legal publisher, Play Console/App Store Connect account ownership, final app identity, privacy disclosures, and support contact before production builds or store submission.
