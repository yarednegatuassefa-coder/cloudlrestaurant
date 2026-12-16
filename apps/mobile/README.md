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
- Search, item quantities, and an in-memory basket subtotal.
- Guest checkout using the existing order-creation API, with pickup, written-address delivery, and dine-in options.
- Enabled payment-method retrieval; manual transfer instructions are shown only when returned by the private tracking API after the order reaches an eligible staff-controlled state.
- Cryptographically generated 43-character tracking tokens stored with Expo SecureStore, retry idempotency, private order tracking, and manual payment-reference submission.
- Adding items and submitting checkout are blocked when live availability cannot be verified.

## Not implemented yet

- Map-pin delivery location selection (written address is supported in this slice).
- Push notifications.
- Offline order submission (not planned).
- ArifPay (merchant approval and official integration details are still pending).

Do not represent the basket as a placed order. The app displays a request receipt only after the existing API confirms durable order creation; Cloud L staff still control order acceptance, final delivery fee, and payment verification.

## Release identity

The Android package and iOS bundle identifier in `app.json` are provisional. Confirm the legal publisher, store-account ownership, and final identifiers before creating production store builds.
