# Replace the Native App with a Static Web App

Geoapp is now Travle, a static web app published to GitHub Pages. The native app needed an API server, store builds and push notification plumbing before anyone could play, and its schedule ran out after 30 days. ADRs 0001 (UN member states) and 0002 (curated land borders) still apply. ADRs 0003 to 0009 and the product specs described the native app, and were deleted with it. They are in git history at commit `3bd2ea9`.

- **Play:** the player travels from country to country instead of building a loose network. Each country entered for the first time asks for its flag, then its capital. The last crossing is automatic, because the destination's name is already on screen.
- **Schedule:** routes are committed as data and loop, getting longer from Monday to Sunday. The first 728 were generated, and any day can be changed by hand. Rebuilding the country data never touches them.
- **Day boundary:** the trip changes at local midnight, not UTC, so everyone gets a new trip each morning. Every trip is built into the app, so a player could look ahead. That's fine without a leaderboard.
- **Borders:** borders of overseas territory (Spain and Morocco at Ceuta, France and Brazil at French Guiana) don't count, because the globe doesn't make them guessable. The game explains this without a penalty.
- **Progress:** stored in the browser only. There are no accounts, so progress doesn't follow a player between devices.
- **Reminders:** none. Daily posts to a Telegram channel were built and then dropped before launch.
