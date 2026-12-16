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
- Adding items is disabled if the availability service cannot be reached.

## Not implemented yet

- Checkout and order submission.
- Private order tracking and secure token storage.
- Payment reference submission.
- Push notifications.
- Offline order submission (not planned).
- ArifPay (merchant approval and official integration details are still pending).

Do not represent the current basket as a placed order. The next build phase adds checkout against the existing validated order API.

## Release identity

The Android package and iOS bundle identifier in `app.json` are provisional. Confirm the legal publisher, store-account ownership, and final identifiers before creating production store builds.
