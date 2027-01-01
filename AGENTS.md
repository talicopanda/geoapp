# Working on Travle

A daily geography game with three practice games beside it: a static React site with no server. Read this first, then [CONTEXT.md](CONTEXT.md) for vocabulary and [docs/adr](docs/adr) for past decisions.

**Merging to `main` publishes to https://travle.scopinho.com straight away.** Pull requests run the tests and the build, but don't deploy.

## Common jobs

- **Change a route, capital, border or accepted name:** follow [docs/routes.md](docs/routes.md). Don't edit files in `src/data` by hand.
- **Change rules or scoring:** `src/game/journey.ts`, then update `src/ui/Help.tsx`, which explains the numbers to players.
- **Change a practice game:** `src/game/games.ts` for questions, scoring and map areas, `src/Game.tsx` for the screens.
- **Change how it looks:** `src/styles.css` and `src/ui`.

Before finishing, run `npm test` and `npm run build`. The build also checks types.

## How it fits together

| Path | What it does |
|---|---|
| `src/game` | Rules, scoring, search, saved progress. Pure functions with no UI, so test changes here |
| `src/globe` | The canvas globe. `renderer.ts` draws and handles gestures, `land.ts` prepares the map |
| `src/ui` | One component per screen or panel |
| `src/App.tsx` | The daily trip. Holds its state and decides what the globe and panel show |
| `src/Game.tsx` | The practice games: Flags, Capitals and Countries |
| `index.html`, `flags/`, `capitals/`, `countries/` | One HTML file per page. All load `src/main.tsx`, which reads `data-game` to know which page it is |
| `src/share.ts` | Share menu, with copying as a fallback |
| `src/update.ts` | Notices a new version when a player returns, so the page can reload |
| `src/data` | Generated files, plus the schedule |
| `scripts` | `build-data.ts` makes the data, `routes.ts` changes the schedule, `schedule.ts` holds its rules |

A trip is a `Journey` that moves through phases: `travel` → `flag` → `capital`, then back to `travel` or on to `done`. `guess`, `answer`, `takeHint` and `giveUp` each return a new `Journey`. After an answer, `App` holds the old question on screen for a moment (`reveal`) while the journey has already moved on, so use `reveal.path` for what's visible.

## Things that break quietly

- **Spoilers.** The destination's flag and capital are questions. Don't show them on the home screen, the map, or in shared text. Country names are answers too, so the globe only names them all (`names` in `Scene`) once a trip is over.
- **Saved progress.** It lives in `localStorage` under `overland:v1`, the game's first name. Renaming the key erases everyone's streaks and stamps. Loading checks every part and resets what doesn't fit, so if you change the shape of `Progress`, `Journey` or `Deck`, update `loadProgress`, `isJourney` or `loadDeck` too, and keep old saves loading.
- **Streaks.** `Progress.days` holds only trips finished on the day. Past trips go in `Progress.late`, so nobody can repair a streak afterwards.
- **Link previews.** Chat apps save the preview image and title for each address. If you change the image, give the file a new name. Shared links end in the trip number for the same reason.
- **Straight lines on the globe.** Curve smoothing is off for speed. Anything drawn needs points no more than `MAX_GAP` degrees apart, or it cuts across the sphere.
- **Globe colours.** The canvas can't read CSS variables directly. Add new ones to the list in `readColours`, with light and dark values in `styles.css`.
- **Pages and home screen apps.** Each page has its own title, icons and `.webmanifest`, so it can be saved to a home screen as a separate app. A new page needs all of those, plus an entry in `vite.config.ts` and in `GAMES`.
- **Practice progress.** Each game saves under its own key, `travle:flags:v1` and so on. On an iPhone, every home screen app has its own storage, separate from Safari.
- **Fading text on the globe.** Don't draw canvas text with `globalAlpha`. Safari's engine keeps it invisible after one frame at 0, while every drawing call still looks right. Check names in a WebKit screenshot, not by counting calls.
- **Paths.** Pages sit at different depths, so relative paths break. Use `import.meta.env.BASE_URL` as `flagUrl` does. `flags/` holds both a page and the flag images, once built.
- **Content policy.** Built pages may load only the site's own files, with no inline scripts or `style` attributes in the HTML. The list is in `vite.config.ts`. It isn't there in development, so check anything new with `npm run preview`.
- **Script names.** `update.ts` finds new versions by looking for `assets/index-*.js`. `vite.config.ts` sets that name, so change them together.
- **Lookalike flags.** Some flags can't be told apart at this size. Add any new pairs to `INDISTINGUISHABLE` in `quiz.ts`, so they're never offered together.
- **Sharing and copying** only work over https or on localhost, and browsers inside other apps often block them. Keep the fallbacks.
- **Dates.** A day is the player's local calendar day, as `YYYY-MM-DD` from `dateKey()`. Don't use `toISOString()` on the current time, which gives the UTC day.

## Checking the interface

The tests don't cover the screens. Look at your change at 390×844, at 320×568, and wider than 860px, where the panel moves to the side. Check light and dark mode. On phones the keyboard takes half the screen, so try a height of about 460px while typing.

To jump straight to a point in a trip, run this in the browser console and reload:

```js
const key = new Date().toLocaleDateString("en-CA");
localStorage["overland:v1"] = JSON.stringify({
  journey: {
    puzzle: { key, number: 1, from: "no", to: "tr" }, par: 3,
    path: ["no", "ru"], visits: [{ id: "ru", flag: true, capital: false }],
    misses: [], hints: [], phase: "travel", outcome: null
  },
  days: {}, stamps: {}, seenIntro: true
});
```

Interface text is plain and short, in British spelling, and uses the terms in `CONTEXT.md`.

## Agent skills

### Issue tracker

Issues and PRDs are tracked in GitHub Issues; external PRs are not a triage request surface. See `docs/agents/issue-tracker.md`. Issues numbered below 36 were written for the earlier native app, so check they still apply before starting one.

### Triage labels

The repo uses the default five-label triage vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

This repo uses a single-context domain docs layout. See `docs/agents/domain.md`.
