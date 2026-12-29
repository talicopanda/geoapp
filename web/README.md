# Overland

A daily trip across borders. Travel from one country to another by land, naming each country on the way, then its flag and its capital.

It's a static site with no server. Every trip is built in, and the device's date picks today's. Its address is [travle.scopinho.com](https://travle.scopinho.com).

## Run it

```sh
npm install
npm run dev
```

`npm test` runs the tests. `npm run preview` serves the built site.

## Deploy

Merging to `main` tests, builds and publishes the site to GitHub Pages (`.github/workflows/deploy.yml`).

The address is set in three places: the repo's Pages settings, a DNS `CNAME` record from `travle` to `talicopanda.github.io`, and `.env`.

## Daily reminders on Telegram

A scheduled action posts each day's trip to a Telegram channel, which anyone can join.

1. In Telegram, create a public channel. Its name is the last part of its `t.me` link.
2. Message [@BotFather](https://t.me/BotFather), send `/newbot`, and copy the token.
3. Add the bot to the channel as an administrator that can post messages.
4. Save both in the repo:

   ```sh
   gh secret set TELEGRAM_BOT_TOKEN                  # paste the token when asked
   gh variable set TELEGRAM_CHANNEL --body YOUR_CHANNEL
   ```

5. Post now to test it, and redeploy so the bell appears in the app:

   ```sh
   gh workflow run reminder.yml
   gh workflow run deploy.yml
   ```

It posts at about 8 am Vancouver time. To change that, edit the time (in UTC) and `REMINDER_TIME_ZONE` in `.github/workflows/reminder.yml`.

GitHub pauses scheduled actions in public repos after 60 days without activity. To resume, run `gh workflow enable reminder.yml`.

## Where things are

| Path | What it does |
|---|---|
| `src/game` | Rules, scoring, schedule and saved progress. No UI |
| `src/globe` | The canvas globe |
| `src/ui`, `src/App.tsx` | Screens |
| `scripts/build-data.ts` | Generates `src/data` and `public/flags` (`npm run data`) |
| `scripts/send-reminder.ts` | Posts to the Telegram channel |

Changing the puzzle rules in `build-data.ts` reshuffles every day, including past ones.

Map data is from Natural Earth, country data from [mledoze/countries](https://github.com/mledoze/countries) (ODbL), and flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT).
