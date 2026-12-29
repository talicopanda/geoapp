/**
 * Builds the country, border, map and flag files. Run with `npm run data` after changing the corrections below.
 * Output is committed. The schedule is separate (see scripts/routes.ts) and is never touched here, but a border
 * change can break a scheduled route, so run `npm test` afterwards.
 */
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoArea, geoCentroid, geoDistance } from "d3-geo";
import type { MultiPolygon, Polygon } from "geojson";
import { feature } from "topojson-client";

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
writeFileSync("src/data/countries.json", `[\n${countries.map((c) => JSON.stringify(c)).join(",\n")}\n]\n`);

// --- Flags ---------------------------------------------------------------------
rmSync("public/flags", { recursive: true, force: true });
mkdirSync("public/flags", { recursive: true });
for (const c of countries) copyFileSync(require.resolve(`flag-icons/flags/4x3/${c.id}.svg`), `public/flags/${c.id}.svg`);

console.log(`${countries.length} countries written. Now run npm test to check the schedule still works.`);
