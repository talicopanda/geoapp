import { countries, country, type Country } from "./countries";
import { quizOptions } from "./quiz";
import { shuffle } from "./random";
import { isCount, keepValid, readSaved, writeSaved } from "./saved";

/** Each game is its own page, saved separately, so it can be its own app on a home screen. */
export const GAMES = ["flags", "capitals", "countries"] as const;
export type GameId = (typeof GAMES)[number];
/** A quiz is ten questions in both directions. A rush is as many as you can in a minute, in one direction. */
export type Mode = "quiz" | "rush";
export const REGIONS = ["World", "Africa", "Americas", "Asia", "Europe", "Oceania"] as const;
export type Region = (typeof REGIONS)[number];

export const QUIZ_LENGTH = 10;
export const RUSH_SECONDS = 60;
/** More than anyone can tap in a minute. */
const RUSH_LENGTH = 200;
/** Right answers in a row before a country counts as learned. */
const LEARNED = 2;

/** `ask` is what the player sees and `answer` is what they choose. A place is a shape on the globe. */
export type Side = "country" | "flag" | "capital" | "place";
export type Question = { id: string; ask: Side; answer: Side; options: string[] };

export type Round = {
  game: GameId;
  mode: Mode;
  region: Region;
  questions: Question[];
  /** One per question answered so far. Empty when the player asked to be shown. */
  picks: string[];
  over: boolean;
  /** The best score before this round. */
  toBeat: number | null;
};

/** What a player has saved for one game. */
export type Deck = {
  region: Region;
  /** Right answers in a row for each country, back to 0 after a miss. Countries never asked are absent. */
  runs: Record<string, number>;
  best: Record<string, number>;
};

export const emptyDeck: Deck = { region: "World", runs: {}, best: {} };
const storageKey = (game: GameId) => `travle:${game}:v1`;

/** Resets only the parts that are damaged. */
export function loadDeck(game: GameId, storage?: Pick<Storage, "getItem">): Deck {
  const saved = readSaved(storageKey(game), storage);
  return {
    ...emptyDeck,
    ...saved,
    region: REGIONS.find((region) => region === saved.region) ?? "World",
    runs: keepValid(saved.runs, isCount),
    best: keepValid(saved.best, isCount)
  };
}

export const saveDeck = (game: GameId, deck: Deck, storage?: Pick<Storage, "setItem">) => writeSaved(storageKey(game), deck, storage);

/** Mexico City and the like answer themselves. */
const givesItselfAway = ({ name, capital }: Country) => name.includes(capital) || capital.includes(name);

/** Countries a game can ask about. Tuvalu is too small to be on the map. */
export const pool = (game: GameId, region: Region): Country[] =>
  countries.filter((c) => {
    if (region !== "World" && c.region !== region) return false;
    if (game === "capitals") return !givesItselfAway(c);
    return game !== "countries" || c.id !== "tv";
  });

export const learned = (deck: Deck, game: GameId, region: Region): string[] =>
  pool(game, region).filter((c) => deck.runs[c.id] >= LEARNED).map((c) => c.id);

/** Every country once, with misses likely to come first and well-known ones last. */
function deal(cards: Country[], runs: Deck["runs"], random: () => number): string[] {
  const weight = (id: string) => (runs[id] === undefined ? 3 : ([8, 3, 1][runs[id]] ?? 0.4));
  return cards
    .map(({ id }) => ({ id, order: random() ** (1 / weight(id)) }))
    .sort((a, b) => b.order - a.order)
    .map(({ id }) => id);
}

const DIRECTIONS: Record<GameId, [ask: Side, answer: Side][]> = {
  flags: [["country", "flag"], ["flag", "country"]],
  capitals: [["country", "capital"], ["capital", "country"]],
  countries: [["country", "place"], ["place", "country"]]
};
const OPTIONS = { flags: "flag", capitals: "capital", countries: "country" } as const;

export function newRound(game: GameId, mode: Mode, deck: Deck, random: () => number = Math.random): Round {
  const { region } = deck;
  const cards = pool(game, region);
  const length = mode === "rush" ? RUSH_LENGTH : QUIZ_LENGTH;
  const ids: string[] = [];
  while (ids.length < length) {
    const next = deal(cards, deck.runs, random);
    if (next[0] === ids[ids.length - 1]) next.push(next.shift()!);
    ids.push(...next);
  }
  const directions = mode === "rush" ? DIRECTIONS[game].slice(0, 1) : DIRECTIONS[game];
  const order = shuffle(Array.from({ length }, (_, i) => directions[i % directions.length]), random);
  const questions = order.map(([ask, answer], i): Question => {
    const options = answer === "place" ? [] : quizOptions(OPTIONS[game], ids[i], String(random())).map((c) => c.id);
    return { id: ids[i], ask, answer, options };
  });
  return { game, mode, region, questions, picks: [], over: false, toBeat: deck.best[`${mode}:${region}`] ?? null };
}

export const isRight = (round: Round, index: number) => round.picks[index] === round.questions[index].id;
export const rightCount = (round: Round) => round.picks.filter((_, i) => isRight(round, i)).length;
export const missed = (round: Round) => [...new Set(round.picks.flatMap((_, i) => (isRight(round, i) ? [] : [round.questions[i].id])))];

export const remember = (deck: Deck, id: string, right: boolean): Deck => ({
  ...deck,
  runs: { ...deck.runs, [id]: right ? (deck.runs[id] ?? 0) + 1 : 0 }
});

export function recordBest(deck: Deck, round: Round): Deck {
  const key = `${round.mode}:${round.region}`;
  const best = Math.max(deck.best[key] ?? 0, rightCount(round));
  return deck.best[key] === best ? deck : { ...deck, best: { ...deck.best, [key]: best } };
}

/** A part of the globe to look at: its centre, and how many degrees to show around it. */
export type MapView = { at: [number, number]; reach: number };

export const REGION_VIEWS: Record<Region, MapView> = {
  World: { at: [15, 20], reach: 90 },
  Africa: { at: [18, 2], reach: 42 },
  Americas: { at: [-85, 8], reach: 68 },
  Asia: { at: [88, 28], reach: 52 },
  Europe: { at: [16, 53], reach: 27 },
  Oceania: { at: [160, -15], reach: 42 }
};

/** Areas small enough to tap a country in. `of` lists subregions, or single countries that need their own area. */
const AREAS: (MapView & { of: string[] })[] = [
  { of: ["ru"], at: [80, 56], reach: 42 },
  { of: ["ag", "kn", "dm", "lc", "vc", "bb", "gd", "tt"], at: [-61.5, 13.8], reach: 5.5 },
  { of: ["mg", "mu", "sc", "km"], at: [49, -14], reach: 17 },
  { of: ["Caribbean"], at: [-74, 20], reach: 9 },
  { of: ["Central America"], at: [-85, 13], reach: 9 },
  { of: ["North America"], at: [-98, 45], reach: 38 },
  { of: ["South America"], at: [-60, -18], reach: 37 },
  { of: ["Western Africa"], at: [-5, 11.5], reach: 19 },
  { of: ["Northern Africa"], at: [12, 24], reach: 28 },
  { of: ["Middle Africa"], at: [16, 2], reach: 17 },
  { of: ["Eastern Africa"], at: [37, -2], reach: 19 },
  { of: ["Southern Africa"], at: [24, -25], reach: 14 },
  { of: ["Western Asia"], at: [45, 29], reach: 19 },
  { of: ["Southern Asia", "Central Asia"], at: [71, 28], reach: 28 },
  { of: ["South-Eastern Asia"], at: [113, 7], reach: 26 },
  { of: ["Eastern Asia"], at: [112, 38], reach: 28 },
  { of: ["Australia and New Zealand", "Melanesia"], at: [155, -22], reach: 34 },
  { of: ["Micronesia", "Polynesia"], at: [168, -2], reach: 40 },
  { of: ["cy", "gr", "Central Europe", "Eastern Europe", "Southeast Europe"], at: [22, 45], reach: 14 },
  { of: ["Northern Europe"], at: [8, 60], reach: 15 },
  { of: ["Western Europe", "Southern Europe"], at: [4, 45], reach: 13 }
];
const areaOf = (c: Country) => AREAS.find(({ of }) => of.includes(c.id)) ?? AREAS.find(({ of }) => of.includes(c.subregion))!;

/** Where to look when asking about a country. It shows the area, so it doesn't point at the answer. */
export function viewOf(id: string): MapView {
  const { at, reach } = areaOf(country(id));
  return { at, reach };
}

/** Every country in the same area, all equally easy to tap. */
export function sharingArea(id: string): string[] {
  const area = areaOf(country(id));
  return pool("countries", "World").filter((c) => areaOf(c) === area).map((c) => c.id);
}
