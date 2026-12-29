# Geoapp

Geoapp is a daily geography puzzle app centered on country-connection challenges.

**The current app is [Overland](web/README.md), in `web/`.** It is a self-contained mobile web app with Telegram reminders, hosted on GitHub Pages at [travle.scopinho.com](https://travle.scopinho.com). See [ADR 0010](docs/adr/0010-web-app-with-telegram-reminders.md) for why it replaced the native app.

Everything below describes the earlier Expo app, which is no longer developed.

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

## Test

Run the automated checks:

```sh
npm run typecheck
npm test
npm run build
```
