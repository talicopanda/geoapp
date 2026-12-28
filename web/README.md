# Overland

A daily trip across borders. Travel from one country to another by land, naming each country you enter, then its flag and its capital.

It's a static web app plus one small Cloudflare Worker that sends Telegram reminders. Both fit in Cloudflare's free plan.

## Run it

```sh
npm install
npm run dev
```

If `npm install` fails with `Cannot read properties of null (reading 'edgesOut')`, that's a bug in npm 11.4. Use `npx npm@latest install`.

`npm test` runs the tests. `npm run preview` runs the built app inside the real Worker runtime at http://localhost:8787.

## Put it online

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up).

```sh
npx wrangler login
npx wrangler d1 create overland   # copy the database_id it prints into wrangler.jsonc
npm run deploy
```

The last command prints the app's address. The game works from here, and the reminder button stays hidden until you connect a bot.

To play it like an app, open the address on a phone and choose **Add to Home Screen**.

For a preview image on shared links, put the address in `.env` and deploy again.

## Turn on Telegram reminders

1. Message [@BotFather](https://t.me/BotFather) in Telegram, send `/newbot`, and copy the token.
2. Connect it, using your app's address:

   ```sh
   read -s TELEGRAM_BOT_TOKEN && export TELEGRAM_BOT_TOKEN   # paste the token, press Enter
   npm run telegram -- https://overland.YOUR-NAME.workers.dev
   ```

3. Open the app, tap the bell, pick a time, and press **Start** in Telegram.

The bell can take a minute to appear. Anyone with the link can subscribe the same way. The bot also answers `/time 8` and `/stop`.

Reminders go out in batches of 40 every five minutes, so up to 480 people can share the same hour before some arrive late.

## Where things are

| Path | What it does |
|---|---|
| `src/game` | Rules, scoring, schedule and saved progress. No UI |
| `src/globe` | The canvas globe |
| `src/ui`, `src/App.tsx` | Screens |
| `worker` | Telegram bot and reminder timer |
| `scripts/build-data.ts` | Generates `src/data` and `public/flags` (`npm run data`) |

Changing the puzzle rules in `build-data.ts` reshuffles every day, including past ones.

Map data is from Natural Earth, country data from [mledoze/countries](https://github.com/mledoze/countries) (ODbL), and flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT).
