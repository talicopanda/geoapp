# Replace the Native App with a Web App and Telegram Reminders

Geoapp is now Overland, a static web app in `web/`, published to GitHub Pages. The native app needed an API server, store builds and push notification plumbing before anyone could play, and its schedule ran out after 30 days. This supersedes ADRs 0003, 0004, 0005, 0007, 0008 and 0009. ADRs 0001 (UN member states) and 0002 (curated land borders) still apply.

- **Play:** the player travels from country to country instead of building a loose network. Each country entered for the first time asks for its flag, then its capital. The last crossing is automatic, because the destination's name is already on screen.
- **Schedule:** 728 generated trips are committed as data and loop, getting longer from Monday to Sunday. Rerunning the generator with new rules changes past days too.
- **Day boundary:** the trip changes at local midnight, not UTC, so everyone gets a new trip each morning. Every trip is built into the app, so a player could look ahead. That's fine without a leaderboard.
- **Borders:** borders of overseas territory (Spain and Morocco at Ceuta, France and Brazil at French Guiana) don't count, because the globe doesn't make them guessable. The game explains this without a penalty.
- **Progress:** stored in the browser only. There are no accounts, so progress doesn't follow a player between devices, or between Telegram's built-in browser and their usual one.
- **Reminders:** a scheduled GitHub Action posts each day's trip to one public Telegram channel. Private messages at a time each player picks would need a server and a subscriber list, which isn't worth it for one message a day.
