# Build V1 as an Expo Mobile App

Geoapp v1 is an Expo React Native mobile app with iOS as the initial launch target. The product depends on daily mobile habits, on-the-go play, and push notifications, so the first production client should be mobile-native rather than a responsive web app.

Expo is preferred over a SwiftUI-only start because the Daily Puzzle's core risk is the reusable geography game model: route validation, shortest paths, hints, scoring, local attempt state, and checkpoint logic. Keeping those rules in shared TypeScript lets the mobile app, App Server, and a later web client reuse the same engine and contracts. A SwiftUI client remains possible later if the iOS experience needs deeper Apple-native polish.
