# Use a Server-Owned Daily Puzzle Contract

Geoapp should expose Daily Puzzle data through an app server even though v1 is a responsive web app. Keeping the daily puzzle contract server-owned lets the web app and quick native-mobile follow-up consume the same source of truth, while the Shared Game Engine remains framework-independent and testable outside React or browser APIs.
