import { geoArea, geoCentroid, geoDistance } from "d3-geo";
import type { Feature, MultiLineString, MultiPolygon, Polygon, Position } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { MAX_GAP, simplifyTopology } from "./simplify";

export type WorldTopology = Topology<{ countries: GeometryCollection }>;
/** One landmass. `detail` holds a version per entry in DETAIL, then the original. */
export type Land = { id?: string; shape: Polygon; detail: Polygon[]; centre: [number, number]; radius: number };

/** Lighter coastlines for wider views. Each stays within about a pixel of the original up to its scale. */
export const DETAIL = [
  { upTo: 520, tolerance: 0.12 },
  { upTo: 1500, tolerance: 0.04 }
];

export function readLand(topology: WorldTopology): Land[] {
  const versions = DETAIL.map(({ tolerance }) => polygonsOf(simplifyTopology(topology, tolerance)));
  const full = polygonsOf(topology);
  return topology.objects.countries.geometries.flatMap((geometry, g) =>
    full[g].map((shape, i): Land => {
      const centre = geoCentroid(shape);
      const radius = Math.max(...shape.coordinates[0].map((p) => geoDistance(centre, p as [number, number])));
      const area = geoArea(shape);
      // A small island can collapse to a line, which on a sphere means "everything but the island".
      const detail = versions.map((version) => (Math.abs(geoArea(version[g][i]) - area) < area / 2 ? version[g][i] : shape));
      return { id: geometry.id as string | undefined, shape, detail: [...detail, shape], centre, radius };
    })
  );
}

/** Grid lines every 10 degrees, with enough points to curve. Only every ninth meridian runs to the poles, so they don't bunch up. */
export function gridLines(): MultiLineString {
  const line = (from: number, to: number, at: (value: number) => Position) =>
    Array.from({ length: Math.ceil((to - from) / MAX_GAP) + 1 }, (_, i) => at(Math.min(to, from + i * MAX_GAP)));
  const coordinates: Position[][] = [];
  for (let lon = -180; lon < 180; lon += 10) {
    const end = lon % 90 === 0 ? 90 : 80;
    coordinates.push(line(-end, end, (lat) => [lon, lat]));
  }
  for (let lat = -80; lat <= 80; lat += 10) coordinates.push(line(-180, 180, (lon) => [lon, lat]));
  return { type: "MultiLineString", coordinates };
}

const polygonsOf = (topology: WorldTopology): Polygon[][] =>
  topology.objects.countries.geometries.map((geometry) => {
    const { geometry: shape } = feature(topology, geometry) as Feature<Polygon | MultiPolygon>;
    const parts: Position[][][] = shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates;
    return parts.map((coordinates) => ({ type: "Polygon", coordinates }));
  });
