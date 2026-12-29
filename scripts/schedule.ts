/** The rules a daily route has to follow, shared by the routes command and the tests. */
import { areNeighbours, country, crossingsBetween, reachable } from "../src/game/countries";

export type Route = [from: string, to: string];

/** Allowed crossings by weekday, Monday first: an easy start building to a long Sunday trip. */
export const LENGTHS = [[3], [3], [4], [4], [5], [5, 6], [6, 7]];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Days before the same two countries can be paired again, and before either can start or end another trip. */
const PAIR_GAP = 180;
const COUNTRY_GAP = 14;
/** Generated Mondays and Tuesdays start and end somewhere most people can picture. */
const FAMILIAR = new Set("ar at be br ca ch cl cn co cz de dk eg es fi fr gb gr hr hu ie il in iq ir it jo ke kr ma mx ng nl no np pe pk pl pt ro rs ru sa se sy th tr tz ua us ve vn za".split(" "));

const canReach = new Set(reachable.map((c) => c.id));

/** Why this route can't run on this day of the schedule, or null when it can. */
export function routeProblem([from, to]: Route, day: number): string | null {
  for (const id of [from, to]) if (!canReach.has(id)) return `${country(id).name} can't be reached by land`;
  if (from === to) return "it starts and ends in the same country";
  if (areNeighbours(from, to)) return "the countries are next door to each other";
  const crossings = crossingsBetween(from, to);
  if (crossings === 0) return "there is no land route between them";
  const allowed = LENGTHS[day % 7];
  if (!allowed.includes(crossings)) return `it takes ${crossings} crossings, and a ${DAYS[day % 7]} needs ${allowed.join(" or ")}`;
  return null;
}

/** Picks routes to follow the existing ones, avoiding recent countries and pairs. */
export function generateRoutes(existing: Route[], count: number, random: () => number): Route[] {
  const routes = [...existing];
  const endpoints = reachable.filter((c) => c.area > 5000);
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const samePair = (a: Route, b: Route) => a.every((id) => b.includes(id));

  for (let day = existing.length; day < existing.length + count; day++) {
    const pool = day % 7 < 2 ? endpoints.filter((c) => FAMILIAR.has(c.id)) : endpoints;
    const recent = new Set(routes.slice(-COUNTRY_GAP).flat());
    const previous = routes.at(-1);
    let chosen: Route | undefined;
    for (let attempt = 0; attempt < 20000 && !chosen; attempt++) {
      const route: Route = [pick(pool).id, pick(pool).id];
      if (recent.has(route[0]) || recent.has(route[1])) continue;
      if (previous && country(previous[0]).region === country(route[0]).region) continue;
      if (routeProblem(route, day)) continue;
      if (routes.slice(-PAIR_GAP).some((old) => samePair(old, route))) continue;
      chosen = route;
    }
    if (!chosen) throw new Error(`No route found for day ${day}`);
    routes.push(chosen);
  }
  return routes.slice(existing.length);
}
