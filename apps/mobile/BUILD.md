# Build and device testing

## Development

```powershell
cd apps/mobile
npm install
npx expo install --check
npx expo start
```

For native modules and reliable device testing, use a development build rather than assuming Expo Go includes every native dependency.

## Android

- Connect a physical Android device with USB debugging enabled, or use an Android emulator.
- Run `npx expo run:android` when the Android SDK and Java toolchain are installed.
- For cloud builds, configure the Cloud L publisher's Expo/EAS account and run `eas build --platform android --profile preview`.

## iOS

- Local iOS simulator/device builds require macOS and Xcode.
- A cloud build can use EAS after the legal publisher and Apple Developer account are confirmed.
- Do not use a personal developer account as the publisher without the business owner's authorization.

## Production release gate

Before a store release, confirm:
- legal publisher and store-account ownership;
- final Android package and iOS bundle identifiers;
- approved Cloud L icon, splash, and store screenshots;
- privacy policy, data-safety disclosures, support contact, and deletion/contact process;
- production API behavior and payment methods;
- physical-device checkout, interrupted-network, accessibility, and security tests.

The current menu screen is a development foundation, not a releasable ordering app.
