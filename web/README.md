# Travle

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

## Where things are

| Path | What it does |
|---|---|
| `src/game` | Rules, scoring, schedule and saved progress. No UI |
| `src/globe` | The canvas globe |
| `src/ui`, `src/App.tsx` | Screens |
| `scripts/build-data.ts` | Generates `src/data` and `public/flags` (`npm run data`) |

Changing the puzzle rules in `build-data.ts` reshuffles every day, including past ones.

Map data is from Natural Earth, country data from [mledoze/countries](https://github.com/mledoze/countries) (ODbL), and flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT).
