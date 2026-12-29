/**
 * Builds every static data file the game needs. Run with `npm run data`.
 * Output is committed, so this only needs re-running when the rules below change.
 *
 * Changing puzzle rules reshuffles the schedule, including days already played.
 */
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoArea, geoCentroid, geoDistance } from "d3-geo";
import type { MultiPolygon, Polygon } from "geojson";
import { feature } from "topojson-client";
import { mulberry32 } from "../src/game/random";

const require = createRequire(import.meta.url);

type Source = {
  name: { common: string; official: string };
  cca2: string; cca3: string; ccn3: string;
  unMember: boolean;
  capital: string[]; altSpellings: string[];
  region: string; subregion: string;
  borders: string[]; area: number;
};

const NAMES: Record<string, string> = {
  COD: "DR Congo", COG: "Republic of the Congo"
};
const CAPITALS: Record<string, string> = {
  GNQ: "Ciudad de la Paz", // Moved from Malabo by decree, January 2026
  SWZ: "Mbabane", // Lobamba is the royal and legislative seat
  MNG: "Ulaanbaatar",
  ZAF: "Pretoria",
  SMR: "San Marino",
  USA: "Washington, D.C."
};
const ALIASES: Record<string, string[]> = {
  GBR: ["Great Britain", "Britain", "UK"], USA: ["America", "USA", "US"], ARE: ["UAE", "Emirates"],
  CZE: ["Czech Republic"], MMR: ["Burma"], SWZ: ["Swaziland"], CIV: ["Cote d'Ivoire"], NLD: ["Holland"],
  TUR: ["Turkey"], TLS: ["East Timor"], MKD: ["Macedonia"], COD: ["Democratic Republic of the Congo", "DRC", "Congo Kinshasa"],
  COG: ["Congo", "Congo Brazzaville"], CAF: ["CAR"], BIH: ["Bosnia"], CPV: ["Cabo Verde"], PNG: ["PNG"], KSA: ["KSA"],
  KOR: ["Korea"], PRK: ["DPRK"]
};
/** Not a land border: the link is a chain of shoals. */
const REMOVED_BORDERS = [["IND", "LKA"]];
/** Real borders of overseas territory. The game explains them rather than allowing the crossing. */
const OVERSEAS_BORDERS = [["ESP", "MAR"], ["FRA", "BRA"], ["FRA", "SUR"]];
/** Map shapes drawn separately by Natural Earth that belong to a UN member under the country list policy. */
const MERGED_SHAPES: Record<string, string> = { Somaliland: "SOM", "N. Cyprus": "CYP", "Åland": "FIN" };

const all = require("world-countries") as Source[];
const source = all.filter((c) => c.unMember && c.cca3 !== "VAT").sort((a, b) => a.name.common.localeCompare(b.name.common));
const idOf = new Map(source.map((c) => [c.cca3, c.cca2.toLowerCase()]));
const samePair = (pairs: string[][], a: string, b: string) => pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

// --- Map -------------------------------------------------------------------
const topology = JSON.parse(readFileSync(require.resolve("world-atlas/countries-50m.json"), "utf8"));
const byNumeric = new Map(source.map((c) => [c.ccn3, c.cca3]));
const shapes = topology.objects.countries.geometries as { id?: string; type: string; properties?: { name: string } }[];
for (const shape of shapes) {
  const cca3 = MERGED_SHAPES[shape.properties!.name] ?? byNumeric.get(shape.id ?? "");
  delete shape.properties;
  if (cca3) shape.id = idOf.get(cca3)!;
  else delete shape.id;
}
delete topology.objects.land;
writeFileSync("src/data/world.json", JSON.stringify(topology));

/** Frame each country on its largest landmass, so France doesn't centre on the Atlantic. */
function frame(id: string): { at: [number, number]; span: number } | null {
  let best: { area: number; polygon: Polygon } | null = null;
  for (const shape of shapes.filter((s) => s.id === id)) {
    const geometry = (feature(topology, shape as never) as unknown as { geometry: Polygon | MultiPolygon }).geometry;
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    for (const coordinates of polygons) {
      const polygon: Polygon = { type: "Polygon", coordinates };
      const area = geoArea(polygon);
      if (!best || area > best.area) best = { area, polygon };
    }
  }
  if (!best) return null;
  const at = geoCentroid(best.polygon);
  const reach = Math.max(...best.polygon.coordinates[0].map((p) => geoDistance(at, p as [number, number])));
  return { at: [+at[0].toFixed(2), +at[1].toFixed(2)], span: +((reach * 180) / Math.PI).toFixed(2) };
}

// --- Countries ---------------------------------------------------------------
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const countries = source.map((c) => {
  const id = idOf.get(c.cca3)!;
  const name = NAMES[c.cca3] ?? c.name.common;
  const latin = c.altSpellings.filter((s) => s.length > 3 && /^[\p{Script=Latin}\p{M}\s'’.,-]+$/u.test(s));
  const aliases = [...new Set([...(ALIASES[c.cca3] ?? []), ...latin])].filter((s) => plain(s) !== plain(name));
  const borders = c.borders
    .filter((b) => idOf.has(b) && !samePair(REMOVED_BORDERS, c.cca3, b) && !samePair(OVERSEAS_BORDERS, c.cca3, b))
    .map((b) => idOf.get(b)!)
    .sort();
  return { id, name, capital: CAPITALS[c.cca3] ?? c.capital[0], aliases, region: c.region, subregion: c.subregion, area: c.area, borders, ...(frame(id) ?? { at: [0, 0] as [number, number], span: 1 }) };
});
const byId = new Map(countries.map((c) => [c.id, c]));

// --- Schedule ------------------------------------------------------------------
function distances(from: string): Map<string, number> {
  const seen = new Map([[from, 0]]);
  const queue = [from];
  for (const id of queue) for (const next of byId.get(id)!.borders) if (!seen.has(next)) { seen.set(next, seen.get(id)! + 1); queue.push(next); }
  return seen;
}
const reach = new Map(countries.map((c) => [c.id, distances(c.id)]));
const mainland = countries.filter((c) => reach.get(c.id)!.size > 10);

/** Crossings by weekday, Monday first: an easy start building to a long Sunday trip. */
const LENGTHS = [[3], [3], [4], [4], [5], [5, 6], [6, 7]];
const WEEKS = 104;
/** Mondays and Tuesdays start and end somewhere most people can picture. */
const FAMILIAR = new Set("ar at be br ca ch cl cn co cz de dk eg es fi fr gb gr hr hu ie il in iq ir it jo ke kr ma mx ng nl no np pe pk pl pt ro rs ru sa se sy th tr tz ua us ve vn za".split(" "));
const random = mulberry32(20261228);
const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
const endpoints = mainland.filter((c) => c.area > 5000);
const usedPairs = new Map<string, number>();
const schedule: [string, string][] = [];
const recent: string[] = [];

for (let day = 0; day < WEEKS * 7; day++) {
  const length = pick(LENGTHS[day % 7]);
  const gentle = day % 7 < 2;
  let chosen: [string, string] | null = null;
  for (let attempt = 0; attempt < 20000 && !chosen; attempt++) {
    const from = pick(endpoints);
    const to = pick(endpoints);
    const pair = [from.id, to.id].sort().join("-");
    if (reach.get(from.id)!.get(to.id) !== length || day - (usedPairs.get(pair) ?? -Infinity) < 180) continue;
    if (recent.includes(from.id) || recent.includes(to.id)) continue;
    if (gentle && !(FAMILIAR.has(from.id) && FAMILIAR.has(to.id))) continue;
    const previous = schedule.at(-1);
    if (previous && byId.get(previous[0])!.region === from.region) continue;
    chosen = [from.id, to.id];
    usedPairs.set(pair, day);
  }
  if (!chosen) throw new Error(`No puzzle found for day ${day}`);
  schedule.push(chosen);
  recent.push(...chosen);
  if (recent.length > 28) recent.splice(0, recent.length - 28);
}

writeFileSync("src/data/countries.json", `[\n${countries.map((c) => JSON.stringify(c)).join(",\n")}\n]\n`);
writeFileSync("src/data/schedule.json", `[\n${schedule.map((p) => JSON.stringify(p)).join(",\n")}\n]\n`);

// --- Flags ---------------------------------------------------------------------
rmSync("public/flags", { recursive: true, force: true });
mkdirSync("public/flags", { recursive: true });
for (const c of countries) copyFileSync(require.resolve(`flag-icons/flags/4x3/${c.id}.svg`), `public/flags/${c.id}.svg`);

console.log(`${countries.length} countries, ${mainland.length} reachable by land, ${schedule.length} puzzles`);
console.log(schedule.slice(0, 14).map(([a, b]) => `${byId.get(a)!.name} → ${byId.get(b)!.name}`).join("\n"));
