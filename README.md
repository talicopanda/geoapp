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

3. On-the-go install: use a Release/internal build so the JavaScript bundle is inside the app and Metro is not required.

```sh
cd apps/mobile
EXPO_PUBLIC_API_BASE_URL=https://YOUR_PUBLIC_API_URL npm run ios:device:release
```

For a shareable beta build, use EAS:

```sh
eas init
EXPO_PUBLIC_API_BASE_URL=https://YOUR_PUBLIC_API_URL eas build --platform ios --profile preview
```

The Daily Route can fall back to bundled game data if the API is unavailable. Push notification registration still needs a public API URL because the iPhone has to send its Expo push token to the app server.

## Test

Run the automated checks:

```sh
npm run typecheck
npm test
npm run build
```
