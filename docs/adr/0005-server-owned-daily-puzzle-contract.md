# Use a Server-Owned Daily Puzzle Contract

Geoapp should expose Daily Puzzle data through an App Server even though v1 attempt validation runs locally in the Expo Mobile App. Keeping the Daily Puzzle contract server-owned lets the Expo Mobile App and any Future Web Client consume the same source of truth for puzzle publication, while the Shared Game Engine remains framework-independent and testable outside React Native, React, browser APIs, and server APIs.

For v1, the server returns one complete Daily Play Packet after initial load. The packet includes puzzle identifiers, UTC date, start and destination country IDs, guess limit, required data versions, scoring and hint configuration, and daily metadata. It does not validate each guess. The client uses bundled game data and the Shared Game Engine to compute shortest paths, route feedback, hints, checkpoint availability, completion, failure, and scoring offline.
