import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { countries } from "../src/countries";

type GeoJsonPosition = [number, number];
type GeoJsonPolygon = GeoJsonPosition[][];
type GeoJsonMultiPolygon = GeoJsonPolygon[];

type NaturalEarthFeature = {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry: {
    type: "Polygon" | "MultiPolygon";
    coordinates: GeoJsonPolygon | GeoJsonMultiPolygon;
  };
};

type NaturalEarthCollection = {
  type: "FeatureCollection";
  features: NaturalEarthFeature[];
};

const naturalEarthUrl = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson";
const naturalEarthScale = "1:10m";
const simplificationTolerance = 0.22;
const backdropSimplificationTolerance = 1.8;
const coordinatePrecision = 1;
const scriptDir = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(scriptDir, "../src/generated/countryGeometries.ts");

async function main() {
  const response = await fetch(naturalEarthUrl);
  if (!response.ok) throw new Error(`Failed to fetch Natural Earth geometries: ${response.status} ${response.statusText}`);

  const collection = (await response.json()) as NaturalEarthCollection;
  const featuresByCode = buildFeatureIndex(collection.features);
  const geometries = countries.flatMap((country) => {
    const feature = findFeature(country, featuresByCode, collection.features);
    if (!feature) return [];
    return [countryGeometry(country.id, feature, simplificationTolerance, "geometry")];
  });
  const backdropGeometries = countries.flatMap((country) => {
    const feature = findFeature(country, featuresByCode, collection.features);
    if (!feature) return [];
    return [countryGeometry(country.id, feature, backdropSimplificationTolerance, "geometry-backdrop")];
  });

  const missing = countries.filter((country) => !geometries.some((geometry) => geometry.countryId === country.id));
  if (missing.length > 0) {
    throw new Error(`Missing Natural Earth geometry for: ${missing.map((country) => `${country.name} (${country.id})`).join(", ")}`);
  }

  await writeFile(outputPath, renderGeneratedFile(geometries, backdropGeometries), "utf8");
  console.log(`Generated ${geometries.length} Natural Earth country geometries and ${backdropGeometries.length} backdrop geometries at ${outputPath}`);
}

function buildFeatureIndex(features: NaturalEarthFeature[]): Map<string, NaturalEarthFeature> {
  const index = new Map<string, NaturalEarthFeature>();
  for (const feature of features) {
    for (const key of ["ISO_A3", "ADM0_A3", "SOV_A3", "GU_A3", "SU_A3", "BRK_A3"]) {
      const value = propertyString(feature, key);
      if (value && value !== "-99") index.set(value.toLowerCase(), feature);
    }
  }
  return index;
}

function findFeature(country: (typeof countries)[number], featuresByCode: Map<string, NaturalEarthFeature>, features: NaturalEarthFeature[]): NaturalEarthFeature | null {
  const byCode = featuresByCode.get(country.id.toLowerCase());
  if (byCode) return byCode;

  const countryNames = new Set([country.name, ...country.aliases].map(normalizeName));
  return (
    features.find((feature) =>
      ["ADMIN", "NAME", "NAME_LONG", "FORMAL_EN", "SOVEREIGNT", "GEOUNIT", "SUBUNIT"].some((key) => {
        const value = propertyString(feature, key);
        return value ? countryNames.has(normalizeName(value)) : false;
      })
    ) ?? null
  );
}

function countryGeometry(countryId: string, feature: NaturalEarthFeature, tolerance: number, assetKeyPrefix: "geometry" | "geometry-backdrop") {
  const polygons = feature.geometry.type === "Polygon" ? [feature.geometry.coordinates as GeoJsonPolygon] : (feature.geometry.coordinates as GeoJsonMultiPolygon);
  const rings = polygons.flat();
  const label = labelPoint(feature, rings);
  const pathData = rings.map((ring) => ringToPath(ring, tolerance)).filter(Boolean).join(" ");

  return {
    countryId,
    assetKey: `${assetKeyPrefix}:${countryId}`,
    pathData,
    labelPoint: label,
    tiny: isTiny(feature, rings)
  };
}

function ringToPath(ring: GeoJsonPosition[], tolerance: number): string {
  const points = simplifyPoints(dedupePoints(ring.map(positionToSourcePoint)), tolerance);
  if (points.length < 3) return "";
  const [first, ...rest] = points;
  return `M${first.x} ${first.y} ${rest.map((point) => `L${point.x} ${point.y}`).join(" ")} Z`;
}

function positionToSourcePoint([longitude, latitude]: GeoJsonPosition) {
  return {
    x: round((longitude + 12) / 0.48),
    y: round((60 - latitude) / 0.45)
  };
}

function labelPoint(feature: NaturalEarthFeature, rings: GeoJsonPolygon) {
  const labelLongitude = propertyNumber(feature, "LABEL_X");
  const labelLatitude = propertyNumber(feature, "LABEL_Y");
  if (labelLongitude !== null && labelLatitude !== null) return positionToSourcePoint([labelLongitude, labelLatitude]);

  const positions = rings.flat();
  const longitudes = positions.map(([longitude]) => longitude);
  const latitudes = positions.map(([, latitude]) => latitude);
  return positionToSourcePoint([(Math.min(...longitudes) + Math.max(...longitudes)) / 2, (Math.min(...latitudes) + Math.max(...latitudes)) / 2]);
}

function isTiny(feature: NaturalEarthFeature, rings: GeoJsonPolygon): boolean {
  const tiny = propertyNumber(feature, "TINY");
  if (tiny !== null && tiny > 0) return true;

  const positions = rings.flat();
  const longitudes = positions.map(([longitude]) => longitude);
  const latitudes = positions.map(([, latitude]) => latitude);
  return Math.max(Math.max(...longitudes) - Math.min(...longitudes), Math.max(...latitudes) - Math.min(...latitudes)) < 1.2;
}

function dedupePoints<T extends { x: number; y: number }>(points: T[]): T[] {
  return points.filter((point, index) => {
    const previous = points[index - 1];
    return !previous || previous.x !== point.x || previous.y !== point.y;
  });
}

function simplifyPoints<T extends { x: number; y: number }>(points: T[], tolerance: number): T[] {
  if (points.length <= 3) return points;
  const closed = points[0].x === points.at(-1)?.x && points[0].y === points.at(-1)?.y;
  const openPoints = closed ? points.slice(0, -1) : points;
  const simplified = douglasPeucker(openPoints, tolerance);
  return closed ? [...simplified, simplified[0]] : simplified;
}

function douglasPeucker<T extends { x: number; y: number }>(points: T[], tolerance: number): T[] {
  if (points.length <= 2) return points;

  let maxDistance = 0;
  let splitIndex = 0;
  for (let index = 1; index < points.length - 1; index += 1) {
    const distance = perpendicularDistance(points[index], points[0], points[points.length - 1]);
    if (distance > maxDistance) {
      maxDistance = distance;
      splitIndex = index;
    }
  }

  if (maxDistance <= tolerance) return [points[0], points[points.length - 1]];
  return [...douglasPeucker(points.slice(0, splitIndex + 1), tolerance).slice(0, -1), ...douglasPeucker(points.slice(splitIndex), tolerance)];
}

function perpendicularDistance(point: { x: number; y: number }, lineStart: { x: number; y: number }, lineEnd: { x: number; y: number }): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  if (dx === 0 && dy === 0) return Math.hypot(point.x - lineStart.x, point.y - lineStart.y);
  return Math.abs(dy * point.x - dx * point.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x) / Math.hypot(dx, dy);
}

function renderGeneratedFile(geometries: ReturnType<typeof countryGeometry>[], backdropGeometries: ReturnType<typeof countryGeometry>[]): string {
  return `import type { CountryGeometry } from "@geoapp/contracts";

export const countryGeometrySource = {
  name: "Natural Earth Admin 0 Countries",
  url: "${naturalEarthUrl}",
  scale: "${naturalEarthScale}",
  simplificationTolerance: ${simplificationTolerance},
  coordinatePrecision: ${coordinatePrecision},
  precision: "${naturalEarthScale} Natural Earth Admin 0 countries converted from lon/lat GeoJSON and simplified with Douglas-Peucker tolerance ${simplificationTolerance} for mobile rendering",
  license: "Public domain",
  boundaryPolicy: "Natural Earth draws de facto boundaries by default"
} as const;

export const countryBackdropGeometrySource = {
  name: "Natural Earth Admin 0 Countries Backdrop",
  url: "${naturalEarthUrl}",
  scale: "${naturalEarthScale}",
  simplificationTolerance: ${backdropSimplificationTolerance},
  coordinatePrecision: ${coordinatePrecision},
  precision: "${naturalEarthScale} Natural Earth Admin 0 countries converted from lon/lat GeoJSON and simplified with Douglas-Peucker tolerance ${backdropSimplificationTolerance} for muted review-mode backdrop rendering",
  license: "Public domain",
  boundaryPolicy: "Natural Earth draws de facto boundaries by default"
} as const;

export const countryGeometries: CountryGeometry[] = ${JSON.stringify(geometries, null, 2)};

export const countryBackdropGeometries: CountryGeometry[] = ${JSON.stringify(backdropGeometries, null, 2)};
`;
}

function propertyString(feature: NaturalEarthFeature, key: string): string | null {
  const value = feature.properties[key];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function propertyNumber(feature: NaturalEarthFeature, key: string): number | null {
  const value = feature.properties[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/gi, " ")
    .trim()
    .toLowerCase();
}

function round(value: number): number {
  const factor = 10 ** coordinatePrecision;
  return Math.round(value * factor) / factor;
}

await main();
