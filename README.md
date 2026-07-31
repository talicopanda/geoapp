# Geoapp

Geoapp is a daily geography puzzle app centered on country-connection challenges.

## Architecture

This PR uses a mobile-first TypeScript workspace:

- `apps/mobile` - Expo React Native app, iOS-first
- `apps/api` - App Server for Daily Play Packet publication
- `packages/contracts` - shared API/domain contract types
- `packages/game-data` - bundled, versioned country data fixture
- `packages/game-engine` - framework-independent route puzzle logic

## Run locally

Install dependencies:

```sh
npm install
```

Start the API server:

```sh
npm run dev:api
```

Start the Expo mobile app in another terminal:

```sh
npm run dev:mobile
```

The mobile app defaults to `http://127.0.0.1:8787`, which is right for the iOS simulator. For a physical device, set `EXPO_PUBLIC_API_BASE_URL` to your machine's LAN URL before starting Expo.

The API dev server listens on `0.0.0.0` by default so physical devices on the same network can reach it. To restrict it to loopback-only, run it with `HOST=127.0.0.1 npm run dev:api`.

## Run on an iPhone away from your network

There are three useful device modes:

1. Same-network dev loop: fastest for local iteration, but the iPhone must reach your Mac.

```sh
EXPO_PUBLIC_API_BASE_URL=http://YOUR_MAC_LAN_IP:8787 npm run dev:api
cd apps/mobile
EXPO_PUBLIC_API_BASE_URL=http://YOUR_MAC_LAN_IP:8787 npm run ios:device
```

2. Tunnel dev loop: the iPhone can be off your Wi-Fi, but your Mac still has to be running Expo and the API still needs a reachable URL.

```sh
cd apps/mobile
npm run start:tunnel
```

3. On-the-go install: use a Release/internal build so the JavaScript bundle is inside the app and Metro is not required. Use bundled Daily Packets when testing away from your computer or before the API is deployed.

```sh
cd apps/mobile
EXPO_PUBLIC_DAILY_PACKET_SOURCE=bundled npm run ios:device:release
```

For a shareable beta build, use EAS:

```sh
eas init
eas build --platform ios --profile preview
```

The `preview` EAS profile uses bundled Daily Packets, which lets the app exercise the same response parsing path without requiring a deployed app server. The current bundled schedule covers 30 daily routes through `2026-08-26`.

Daily reminders for this beta can be scheduled locally on the iPhone, so they do not require our backend, Expo Push Service, or Apple Push Notification service. Server push registration still exists as a foundation for later targeted or server-driven reminders, and that future path will need a public API URL.

## Test

Run the automated checks:

```sh
npm run typecheck
npm test
npm run build
```
