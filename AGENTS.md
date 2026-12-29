# Working on Travle

A daily geography game: a static React site with no server. Read this first, then [CONTEXT.md](CONTEXT.md) for vocabulary and [docs/adr](docs/adr) for past decisions.

**Merging to `main` publishes to https://travle.scopinho.com straight away.** Pull requests run the tests and the build, but don't deploy.

## Common jobs

- **Change a route, capital, border or accepted name:** follow [docs/routes.md](docs/routes.md). Don't edit files in `src/data` by hand.
- **Change rules or scoring:** `src/game/journey.ts`, then update `src/ui/Help.tsx`, which explains the numbers to players.
- **Change how it looks:** `src/styles.css` and `src/ui`.

Before finishing, run `npm test` and `npm run build`. The build also checks types.

## How it fits together

| Path | What it does |
|---|---|
| `src/game` | Rules, scoring, search, saved progress. Pure functions with no UI, so test changes here |
| `src/globe` | The canvas globe. `renderer.ts` draws and handles gestures, `land.ts` prepares the map |
| `src/ui` | One component per screen or panel |
| `src/App.tsx` | Holds all state and decides what the globe and panel show |
| `src/share.ts` | Share menu, with copying as a fallback |
| `src/update.ts` | Notices a new version when a player returns, so the page can reload |
| `src/data` | Generated files, plus the schedule |
| `scripts` | `build-data.ts` makes the data, `routes.ts` changes the schedule, `schedule.ts` holds its rules |

A trip is a `Journey` that moves through phases: `travel` → `flag` → `capital`, then back to `travel` or on to `done`. `guess`, `answer`, `takeHint` and `giveUp` each return a new `Journey`. After an answer, `App` holds the old question on screen for a moment (`reveal`) while the journey has already moved on, so use `reveal.path` for what's visible.

## Things that break quietly

- **Spoilers.** The destination's flag and capital are questions. Don't show them on the home screen, the map, or in shared text.
- **Saved progress.** It lives in `localStorage` under `overland:v1`, the game's first name. Renaming the key erases everyone's streaks and stamps. If you change the shape of `Progress` or `Journey`, keep old saves loading.
- **Streaks.** `Progress.days` holds only trips finished on the day. Past trips go in `Progress.late`, so nobody can repair a streak afterwards.
- **Link previews.** Chat apps save the preview image and title for each address. If you change the image, give the file a new name. Shared links end in the trip number for the same reason.
- **Straight lines on the globe.** Curve smoothing is off for speed. Anything drawn needs points no more than `MAX_GAP` degrees apart, or it cuts across the sphere.
- **Globe colours.** The canvas can't read CSS variables directly. Add new ones to the list in `readColours`, with light and dark values in `styles.css`.
- **Paths.** Keep them relative, or use `import.meta.env.BASE_URL` as `flagUrl` does. Absolute paths break when the site is served from a subfolder.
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
