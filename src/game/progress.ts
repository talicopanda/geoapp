import { isCountry } from "./countries";
import { previousDay } from "./daily";
import { isJourney, score, type Journey } from "./journey";
import { isCount, isRecord, keepValid, readSaved, writeSaved } from "./saved";

export type Stamp = { flag: boolean; capital: boolean; visits: number };
export type Finished = { total: number; arrived: boolean };
export type Progress = {
  /** Journeys still worth restoring: today's, finished or not. */
  journey: Journey | null;
  /** Daily trips finished on the day. The streak and average come from these alone. */
  days: Record<string, Finished>;
  /** Best result for each past trip played later, by its original date. */
  late: Record<string, Finished>;
  stamps: Record<string, Stamp>;
  seenIntro: boolean;
};

export const emptyProgress: Progress = { journey: null, days: {}, late: {}, stamps: {}, seenIntro: false };
/** The game's first name. Changing it would erase everyone's saved progress. */
const KEY = "overland:v1";

const isFinished = (value: unknown): value is Finished => isRecord(value) && isCount(value.total) && typeof value.arrived === "boolean";
const isStamp = (value: unknown, id: string): value is Stamp =>
  isCountry(id) && isRecord(value) && typeof value.flag === "boolean" && typeof value.capital === "boolean" && isCount(value.visits);

/** Resets only the parts that are damaged, so one bad entry can't cost a player their streak. */
export function loadProgress(storage?: Pick<Storage, "getItem">): Progress {
  const saved = readSaved(KEY, storage);
  return {
    ...emptyProgress,
    ...saved,
    journey: isJourney(saved.journey) ? saved.journey : null,
    days: keepValid(saved.days, isFinished),
    late: keepValid(saved.late, isFinished),
    stamps: keepValid(saved.stamps, isStamp),
    seenIntro: saved.seenIntro === true
  };
}

export const saveProgress = (progress: Progress, storage?: Pick<Storage, "setItem">) => writeSaved(KEY, progress, storage);

/** Records a finished visit in the passport. A stamp keeps the best answer ever given. */
export function stampVisit(progress: Progress, visit: { id: string; flag: boolean | null; capital: boolean | null }): Progress {
  const old = progress.stamps[visit.id] ?? { flag: false, capital: false, visits: 0 };
  const stamp = { flag: old.flag || !!visit.flag, capital: old.capital || !!visit.capital, visits: old.visits + 1 };
  return { ...progress, stamps: { ...progress.stamps, [visit.id]: stamp } };
}

/** Records a finished trip. Today's counts once, a past trip keeps its best result, and practice isn't recorded. */
export function finishTrip(progress: Progress, journey: Journey, today: string): Progress {
  const { key, number } = journey.puzzle;
  if (number === null) return progress;
  const result = { total: score(journey).total, arrived: journey.outcome === "arrived" };
  if (key === today) return progress.days[key] ? progress : { ...progress, days: { ...progress.days, [key]: result } };
  const old = progress.late[key];
  return old && old.total >= result.total ? progress : { ...progress, late: { ...progress.late, [key]: result } };
}

/** The best score for a date, whenever it was played, or null if it never was. */
export function bestScore({ days, late }: Progress, key: string): number | null {
  const totals = [days[key], late[key]].filter((result) => result !== undefined).map((result) => result.total);
  return totals.length ? Math.max(...totals) : null;
}

/** Days in a row finished, still alive if today hasn't been played yet. */
export function streak(days: Record<string, Finished>, today: string): number {
  let day = days[today] ? today : previousDay(today);
  let count = 0;
  while (days[day]) {
    count++;
    day = previousDay(day);
  }
  return count;
}

export const isStamped = (stamp?: Stamp) => !!stamp?.flag && !!stamp.capital;
