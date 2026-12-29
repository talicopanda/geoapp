import schedule from "../data/schedule.json";

export type Puzzle = { key: string; number: number | null; from: string; to: string };

const DAY = 86_400_000;
const FIRST_DAY = Date.UTC(2026, 11, 28);

/** Calendar date as YYYY-MM-DD in the given time zone (the device's own by default). */
export function dateKey(now = new Date(), timeZone?: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export const dayIndex = (key: string) => Math.round((Date.parse(`${key}T00:00:00Z`) - FIRST_DAY) / DAY);

export const dateOfIndex = (index: number) => new Date(FIRST_DAY + index * DAY).toISOString().slice(0, 10);

/** The puzzle for a date. The schedule loops, so there is always one. */
export function dailyPuzzle(key: string): Puzzle {
  const index = dayIndex(key);
  const [from, to] = schedule[((index % schedule.length) + schedule.length) % schedule.length];
  return { key, number: index + 1, from, to };
}

export const previousDay = (key: string) => new Date(Date.parse(`${key}T00:00:00Z`) - DAY).toISOString().slice(0, 10);

/** An unscored trip outside the daily schedule. */
export function practicePuzzle(random: () => number = Math.random): Puzzle {
  const [from, to] = schedule[Math.floor(random() * schedule.length)];
  const flip = random() < 0.5;
  return { key: `practice-${Math.floor(random() * 1e9)}`, number: null, from: flip ? to : from, to: flip ? from : to };
}
