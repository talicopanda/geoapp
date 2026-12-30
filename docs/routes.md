# Changing routes and countries

## Daily routes

Routes live in `src/data/schedule.json`, one `[start, destination]` pair of country codes per line. The first line is Monday 28 December 2026, the next is the day after, and so on. After the last line the schedule starts again.

Use the command rather than counting lines. It finds the right day and refuses routes that wouldn't work.

```sh
npm run routes                                      # the next 14 days
npm run routes -- 2027-01-05                        # one day
npm run routes -- 2027-01-05 Portugal Italy         # change a day
npm run routes -- 2027-01-08 "South Korea" Croatia  # quote names with spaces
npm run routes -- add 4                             # add four generated weeks to the end
```

Then run `npm test` and merge. Players get the change the next time they load the site.

### What makes a valid route

| Day | Border crossings on the shortest route |
|---|---|
| Monday, Tuesday | 3 |
| Wednesday, Thursday | 4 |
| Friday | 5 |
| Saturday | 5 or 6 |
| Sunday | 6 or 7 |

Both countries must be reachable by land and on the same landmass, so there are no routes between the Americas and the rest of the world.

Generated routes also avoid repeating a country within 14 days or a pair within 180. Hand-picked ones don't have to, but it's a good habit.

The rules are in `scripts/schedule.ts`. The tests check every route against them, so changing a rule means fixing the routes that break it.

### Two things to avoid

- **Changing a day that has started.** People may have played it, and would no longer be comparing the same route. The command refuses unless you add `--force`.
- **Changing the number of routes once the schedule has looped** (after the last date `npm run routes` prints). It would change which route falls on every later day.

## Countries, capitals and borders

`src/data/countries.json` is generated, so don't edit it. Make corrections at the top of `scripts/build-data.ts`:

| To change | Edit |
|---|---|
| A country's name | `NAMES` |
| A capital | `CAPITALS` |
| Other names players can type | `ALIASES` |
| A border that isn't real | `REMOVED_BORDERS` |
| A border that only exists overseas | `OVERSEAS_BORDERS`, plus a message in `OVERSEAS` in `src/game/journey.ts` |

These use three-letter codes (`FRA`). Everything in `src` uses two-letter ones (`fr`).

Then run:

```sh
npm run data
npm test
```

`npm run data` never touches the schedule. If a border change makes a scheduled route too short, too long or impossible, the tests name the date so you can replace it.

### Other game content

- **Notes on unusual borders**, such as Kaliningrad: `NOTES` in `src/game/journey.ts`
- **Flags that are easy to mix up**, used as wrong answers: `LOOKALIKES` in `src/game/quiz.ts`. Ones too alike to be fair go in `INDISTINGUISHABLE`
- **Scoring, tickets and hints**: `src/game/journey.ts`. Update `src/ui/Help.tsx` to match, because it explains the numbers to players.
