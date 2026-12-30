import { areNeighbours, country, crossingsBetween, isCountry, shortestRoute } from "./countries";
import type { Puzzle } from "./daily";
import { isRecord } from "./saved";

export const TICKETS = 5;

export type Visit = { id: string; flag: boolean | null; capital: boolean | null };
export type Hint = { from: string; next: string; level: 1 | 2 };
export type Phase = "travel" | "flag" | "capital" | "done";

export type Journey = {
  puzzle: Puzzle;
  par: number;
  /** Every country entered in order, starting country included. Backtracking repeats entries. */
  path: string[];
  /** One quiz per country entered for the first time. */
  visits: Visit[];
  misses: string[];
  hints: Hint[];
  phase: Phase;
  outcome: "arrived" | "stranded" | null;
};

export type GuessResult =
  | { kind: "moved" | "returned"; id: string }
  | { kind: "here" | "repeat" | "overseas" | "no-border"; id: string };

const OVERSEAS: Record<string, string> = {
  "es-ma": "Spain does touch Morocco, at Ceuta and Melilla, but overseas borders don't count here.",
  "br-fr": "France does border Brazil, through French Guiana, but overseas borders don't count here.",
  "fr-sr": "France does border Suriname, through French Guiana, but overseas borders don't count here."
};
const NOTES: Record<string, string> = {
  "lt-ru": "You crossed at Kaliningrad, Russia's enclave on the Baltic.",
  "pl-ru": "You crossed at Kaliningrad, Russia's enclave on the Baltic.",
  "az-tr": "You crossed at Nakhchivan, a part of Azerbaijan cut off from the rest.",
  "bw-zm": "You crossed at Kazungula, one of the shortest borders in the world.",
  "kp-ru": "This border is only about 17 km long, along the Tumen River.",
  "af-cn": "You crossed the narrow Wakhan Corridor."
};
const pairKey = (a: string, b: string) => [a, b].sort().join("-");

export const overseasNote = (a: string, b: string) => OVERSEAS[pairKey(a, b)];
export const crossingNote = (a: string, b: string): string | undefined => NOTES[pairKey(a, b)];

export function startJourney(puzzle: Puzzle): Journey {
  return {
    puzzle,
    par: crossingsBetween(puzzle.from, puzzle.to),
    path: [puzzle.from],
    visits: [],
    misses: [],
    hints: [],
    phase: "travel",
    outcome: null
  };
}

const isPuzzle = (value: unknown): value is Puzzle =>
  isRecord(value) && typeof value.key === "string" && (value.number === null || Number.isInteger(value.number))
  && isCountry(value.from) && isCountry(value.to) && value.from !== value.to && !!shortestRoute(value.from, value.to);
const isAnswer = (value: unknown) => value === null || typeof value === "boolean";
const isVisit = (value: unknown): value is Visit => isRecord(value) && isCountry(value.id) && isAnswer(value.flag) && isAnswer(value.capital);
const isMiss = (value: unknown): value is string => {
  const ids = typeof value === "string" ? value.split(">") : [];
  return ids.length === 2 && ids.every(isCountry);
};
const isHint = (value: unknown): value is Hint =>
  isRecord(value) && isCountry(value.from) && isCountry(value.next) && (value.level === 1 || value.level === 2);
const isListOf = <T>(value: unknown, isItem: (item: unknown) => item is T): value is T[] => Array.isArray(value) && value.every(isItem);

/**
 * Whether a saved trip can be played on from where it stopped. It doesn't check each crossing against
 * today's borders, because those can be corrected while a trip is under way.
 */
export function isJourney(value: unknown): value is Journey {
  if (!isRecord(value)) return false;
  const { puzzle, par, path, visits, misses, hints, phase, outcome } = value;
  if (!isPuzzle(puzzle) || !Number.isInteger(par) || (par as number) < 1) return false;
  if (!isListOf(path, isCountry) || !isListOf(visits, isVisit) || !isListOf(misses, isMiss) || !isListOf(hints, isHint)) return false;
  const last = path[path.length - 1];
  if (phase === "travel") return outcome === null && last !== puzzle.to && isCountry(last) && !!shortestRoute(last, puzzle.to);
  if (phase === "flag" || phase === "capital") return outcome === null && path.length > 1 && visits[visits.length - 1]?.id === last;
  return phase === "done" && (outcome === "arrived" ? path.length > 1 && last === puzzle.to : outcome === "stranded" && path.length > 0);
}

export const here = (journey: Journey) => journey.path[journey.path.length - 1];
export const crossings = (journey: Journey) => journey.path.length - 1;
export const ticketsLeft = (journey: Journey) => TICKETS - journey.misses.length;
export const currentVisit = (journey: Journey) => journey.visits[journey.visits.length - 1];
export const activeHint = (journey: Journey) => {
  const hint = journey.hints[journey.hints.length - 1];
  return journey.phase === "travel" && hint?.from === here(journey) ? hint : undefined;
};

export function guess(journey: Journey, id: string): { journey: Journey; result: GuessResult } {
  if (journey.phase !== "travel") throw new Error("Not travelling");
  const from = here(journey);
  if (id === from) return { journey, result: { kind: "here", id } };

  if (areNeighbours(from, id)) {
    const known = id === journey.puzzle.from || journey.visits.some((v) => v.id === id);
    const next: Journey = { ...journey, path: [...journey.path, id] };
    if (known) return { journey: next, result: { kind: "returned", id } };
    next.visits = [...journey.visits, { id, flag: null, capital: null }];
    next.phase = "flag";
    return { journey: next, result: { kind: "moved", id } };
  }

  if (overseasNote(from, id)) return { journey, result: { kind: "overseas", id } };
  // Keyed by border, so the same name can still be a fresh mistake from another country.
  if (journey.misses.includes(`${from}>${id}`)) {
    return { journey, result: { kind: "repeat", id } };
  }
  const next: Journey = { ...journey, misses: [...journey.misses, `${from}>${id}`] };
  if (ticketsLeft(next) <= 0) {
    next.phase = "done";
    next.outcome = "stranded";
  }
  return { journey: next, result: { kind: "no-border", id } };
}

export function answer(journey: Journey, id: string): Journey {
  const visit = currentVisit(journey);
  if (!visit || (journey.phase !== "flag" && journey.phase !== "capital")) throw new Error("No question to answer");
  const visits = [...journey.visits.slice(0, -1), { ...visit, [journey.phase]: id === visit.id }];
  if (journey.phase === "flag") return { ...journey, visits, phase: "capital" };
  const { to } = journey.puzzle;
  if (visit.id === to) return { ...journey, visits, phase: "done", outcome: "arrived" };
  // The destination's name is on screen all along, so typing it would test nothing. Cross straight over.
  if (areNeighbours(visit.id, to)) {
    return { ...journey, path: [...journey.path, to], visits: [...visits, { id: to, flag: null, capital: null }], phase: "flag" };
  }
  return { ...journey, visits, phase: "travel" };
}

/** First hint in a country points at the next one on a best route; the second names it. */
export function takeHint(journey: Journey): Journey {
  if (journey.phase !== "travel") return journey;
  const current = activeHint(journey);
  if (current?.level === 2) return journey;
  if (current) return { ...journey, hints: [...journey.hints.slice(0, -1), { ...current, level: 2 }] };
  const from = here(journey);
  const next = shortestRoute(from, journey.puzzle.to)![1];
  return { ...journey, hints: [...journey.hints, { from, next, level: 1 }] };
}

export const giveUp = (journey: Journey): Journey => ({ ...journey, phase: "done", outcome: "stranded" });

export type Score = { total: number; route: number; knowledge: number; penalty: number; correct: number; asked: number };

export function score(journey: Journey): Score {
  const arrived = journey.outcome === "arrived";
  const correct = journey.visits.reduce((n, v) => n + (v.flag ? 1 : 0) + (v.capital ? 1 : 0), 0);
  const asked = journey.visits.length * 2;
  const route = arrived ? Math.round((40 * journey.par) / crossings(journey)) : 0;
  // A stranded trip is measured against the full route, so stopping early can't beat arriving.
  const knowledge = Math.round((60 * correct) / Math.max(asked, arrived ? 1 : journey.par * 2));
  const penalty = journey.misses.length * 4 + journey.hints.reduce((n, h) => n + h.level * 4, 0);
  return { total: Math.max(0, route + knowledge - penalty), route, knowledge, penalty, correct, asked };
}

export function rank(journey: Journey): string {
  if (journey.outcome !== "arrived") return "Stranded";
  const { total } = score(journey);
  if (total === 100) return "Flawless";
  if (total >= 85) return "Cartographer";
  if (total >= 70) return "Navigator";
  if (total >= 50) return "Explorer";
  return "Wanderer";
}

/** Spoiler-free: one square per country stamped, with nothing that names the route. */
export function shareText(journey: Journey, url: string): string {
  const { total } = score(journey);
  const { puzzle, par } = journey;
  const squares = journey.visits
    .filter((v) => v.capital !== null)
    .map((v) => (v.flag && v.capital ? "🟩" : v.flag || v.capital ? "🟨" : "🟥"))
    .join("");
  const trip = journey.outcome === "arrived" ? `${crossings(journey)} crossings (best ${par})` : "Stranded on the way";
  const title = puzzle.number ? `Travle #${puzzle.number}` : "Travle practice trip";
  // Chat apps save the preview for each address, so every trip gets its own and always shows a current one.
  const link = `${url}?${puzzle.number ?? "practice"}`;
  return [`${title}: ${total}/100`, `${country(puzzle.from).name} → ${country(puzzle.to).name}`, trip, squares, link].filter(Boolean).join("\n");
}
