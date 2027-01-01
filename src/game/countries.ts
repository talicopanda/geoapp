import data from "../data/countries.json";

export type Country = {
  id: string;
  name: string;
  capital: string;
  aliases: string[];
  region: string;
  subregion: string;
  area: number;
  borders: string[];
  /** Centre of the largest landmass, as [longitude, latitude]. */
  at: [number, number];
  /** Angular radius of that landmass in degrees. */
  span: number;
};

export const countries = data as unknown as Country[];
const byId = new Map(countries.map((c) => [c.id, c]));

/** Countries drawn on the globe. Tuvalu is too small for the map data. */
export const onMap = countries.filter((c) => c.id !== "tv");

export const isCountry = (id: unknown): id is string => byId.has(id as string);

export function country(id: string): Country {
  const found = byId.get(id);
  if (!found) throw new Error(`Unknown country: ${id}`);
  return found;
}

export const areNeighbours = (a: string, b: string) => country(a).borders.includes(b);

export const flagUrl = (id: string) => `${import.meta.env.BASE_URL}flags/${id}.svg`;

/** Shortest land route including both ends, or null when none exists. */
export function shortestRoute(from: string, to: string): string[] | null {
  const cameFrom = new Map<string, string | null>([[from, null]]);
  const queue = [from];
  for (const id of queue) {
    if (id === to) {
      const route: string[] = [];
      for (let step: string | null = to; step; step = cameFrom.get(step) ?? null) route.unshift(step);
      return route;
    }
    for (const next of country(id).borders) {
      if (!cameFrom.has(next)) {
        cameFrom.set(next, id);
        queue.push(next);
      }
    }
  }
  return null;
}

export const crossingsBetween = (from: string, to: string) => (shortestRoute(from, to)?.length ?? 1) - 1;

/** Every country connected to the two large landmasses, so every one a journey can visit. */
export const reachable: Country[] = (() => {
  const seen = new Set<string>();
  for (const root of ["fr", "br"]) {
    const queue = [root];
    seen.add(root);
    for (const id of queue) for (const next of country(id).borders) if (!seen.has(next)) { seen.add(next); queue.push(next); }
  }
  return countries.filter((c) => seen.has(c.id));
})();

const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();

const searchIndex = countries.map((c) => ({ country: c, terms: [c.name, ...c.aliases].map(fold) }));

/** Name matches, best first: exact, then start of name, then start of a later word. Other names need four letters, so "po" doesn't suggest Ireland. */
export function searchCountries(text: string, limit = 4): Country[] {
  const query = fold(text).replace(/^the /, "");
  if (!query) return [];
  const ranked: { country: Country; rank: number }[] = [];
  for (const { country: c, terms } of searchIndex) {
    let rank = Infinity;
    terms.forEach((term, i) => {
      const penalty = i === 0 ? 0 : 0.5;
      if (term === query) rank = Math.min(rank, penalty);
      else if (i > 0 && query.length < 4) return;
      else if (term.startsWith(query)) rank = Math.min(rank, 1 + penalty);
      else if (query.length > 1 && term.includes(` ${query}`)) rank = Math.min(rank, 2 + penalty);
    });
    if (rank < Infinity) ranked.push({ country: c, rank });
  }
  return ranked
    .sort((a, b) => a.rank - b.rank || a.country.name.localeCompare(b.country.name))
    .slice(0, limit)
    .map((r) => r.country);
}

export const matchesExactly = (c: Country, text: string) => {
  const query = fold(text);
  return [c.name, ...c.aliases].some((term) => fold(term) === query);
};
