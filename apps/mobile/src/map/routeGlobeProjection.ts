import type { CountryId } from "@geoapp/contracts";
import type { GlobeCoordinate, RouteGlobeCameraFit, RouteGlobeCountry } from "./routeGlobeModel";

export type GlobeRotation = {
  latitude: number;
  longitude: number;
};

export type GlobeViewport = {
  width: number;
  height: number;
  zoom: number;
};

export type ProjectedPoint = {
  x: number;
  y: number;
};

export type ProjectedCountryPath = {
  countryId: CountryId;
  pathData: string;
  polygons: ProjectedPoint[][];
  focused: boolean;
};

type SourcePoint = {
  coordinate: GlobeCoordinate;
};

type RotatedPoint = ProjectedPoint & {
  z: number;
};

export function rotationFromCameraFit(fit: RouteGlobeCameraFit): GlobeRotation {
  return {
    latitude: fit.center.latitude,
    longitude: fit.center.longitude
  };
}

export function normalizeGlobeRotation(rotation: GlobeRotation): GlobeRotation {
  return {
    latitude: normalizeDegrees(rotation.latitude),
    longitude: normalizeDegrees(rotation.longitude)
  };
}

export function projectRouteCountries(options: {
  countries: RouteGlobeCountry[];
  rotation: GlobeRotation;
  viewport: GlobeViewport;
}): ProjectedCountryPath[] {
  return options.countries
    .map((country) => projectCountry(country, options.rotation, options.viewport))
    .filter((country): country is ProjectedCountryPath => Boolean(country));
}

export function projectCoordinateLine(options: {
  coordinates: GlobeCoordinate[];
  rotation: GlobeRotation;
  viewport: GlobeViewport;
}): string | null {
  const segments = visibleLineSegments(
    options.coordinates.map((coordinate) => rotateCoordinate(coordinate, options.rotation, options.viewport))
  );
  if (segments.length === 0) return null;
  return segments.map(pointsToOpenSvgPath).join(" ");
}

export function projectCountry(country: RouteGlobeCountry, rotation: GlobeRotation, viewport: GlobeViewport): ProjectedCountryPath | null {
  const projectedPolygons = parsePathPolygons(country.geometry.pathData)
    .map((polygon) => polygon.map((point) => point.coordinate))
    .flatMap((polygon) => visiblePolygonSegments(polygon, rotation, viewport));

  if (projectedPolygons.length === 0) return null;

  return {
    countryId: country.country.id,
    focused: country.focused,
    polygons: projectedPolygons,
    pathData: projectedPolygons.map(pointsToSvgPath).join(" ")
  };
}

export function pickProjectedCountry(options: {
  x: number;
  y: number;
  countries: ProjectedCountryPath[];
}): CountryId | null {
  const point = { x: options.x, y: options.y };
  for (const country of [...options.countries].reverse()) {
    if (country.polygons.some((polygon) => pointInPolygon(point, polygon))) return country.countryId;
  }
  return null;
}

export function parsePathPolygons(pathData: string): SourcePoint[][] {
  const tokens = [...pathData.matchAll(/([MLZ])(?:\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?))?/g)];
  const polygons: SourcePoint[][] = [];
  let current: SourcePoint[] = [];

  for (const token of tokens) {
    const command = token[1];
    if (command === "M") {
      if (current.length > 0) polygons.push(current);
      current = [{ coordinate: sourcePointToCoordinate({ x: Number(token[2]), y: Number(token[3]) }) }];
    } else if (command === "L") {
      current.push({ coordinate: sourcePointToCoordinate({ x: Number(token[2]), y: Number(token[3]) }) });
    } else if (command === "Z" && current.length > 0) {
      polygons.push(current);
      current = [];
    }
  }

  if (current.length > 0) polygons.push(current);
  return polygons.filter((polygon) => polygon.length >= 3);
}

export function sourcePointToCoordinate(point: { x: number; y: number }): GlobeCoordinate {
  return {
    latitude: clamp(60 - point.y * 0.45, -85, 85),
    longitude: clamp(-12 + point.x * 0.48, -180, 180)
  };
}

function visiblePolygonSegments(polygon: GlobeCoordinate[], rotation: GlobeRotation, viewport: GlobeViewport): ProjectedPoint[][] {
  const rotated = polygon.map((coordinate) => rotateCoordinate(coordinate, rotation, viewport));
  const clipped: ProjectedPoint[] = [];

  for (let index = 0; index < rotated.length; index += 1) {
    const current = rotated[index];
    const next = rotated[(index + 1) % rotated.length];
    const currentVisible = current.z >= 0;
    const nextVisible = next.z >= 0;

    if (currentVisible) clipped.push(current);
    if (currentVisible !== nextVisible) clipped.push(interpolateHorizonPoint(current, next));
  }

  const deduped = dedupeAdjacentPoints(clipped);
  return deduped.length >= 3 ? [deduped] : [];
}

function visibleLineSegments(points: RotatedPoint[]): ProjectedPoint[][] {
  const segments: ProjectedPoint[][] = [];
  let currentSegment: ProjectedPoint[] = [];

  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const currentVisible = current.z >= 0;
    const nextVisible = next.z >= 0;

    if (currentVisible && currentSegment.length === 0) currentSegment.push(current);
    if (currentVisible !== nextVisible) {
      currentSegment.push(interpolateHorizonPoint(current, next));
      if (currentSegment.length >= 2) segments.push(currentSegment);
      currentSegment = [];
      if (nextVisible) currentSegment.push(interpolateHorizonPoint(current, next));
    }
    if (nextVisible) currentSegment.push(next);
  }

  if (currentSegment.length >= 2) segments.push(dedupeAdjacentPoints(currentSegment));
  return segments.filter((segment) => segment.length >= 2);
}

function rotateCoordinate(coordinate: GlobeCoordinate, rotation: GlobeRotation, viewport: GlobeViewport): RotatedPoint {
  const vector = coordinateToVector(coordinate);
  const longitude = degreesToRadians(-rotation.longitude);
  const afterLongitude = rotateY(vector, longitude);
  const afterLatitude = rotateX(afterLongitude, degreesToRadians(rotation.latitude));
  const radius = (Math.min(viewport.width, viewport.height) / 2) * 0.84 * viewport.zoom;

  return {
    x: viewport.width / 2 + afterLatitude.x * radius,
    y: viewport.height / 2 - afterLatitude.y * radius,
    z: afterLatitude.z
  };
}

function coordinateToVector(coordinate: GlobeCoordinate) {
  const latitude = degreesToRadians(coordinate.latitude);
  const longitude = degreesToRadians(coordinate.longitude);
  const cosLatitude = Math.cos(latitude);

  return {
    x: cosLatitude * Math.sin(longitude),
    y: Math.sin(latitude),
    z: cosLatitude * Math.cos(longitude)
  };
}

function rotateY(point: { x: number; y: number; z: number }, angle: number) {
  return {
    x: point.x * Math.cos(angle) + point.z * Math.sin(angle),
    y: point.y,
    z: -point.x * Math.sin(angle) + point.z * Math.cos(angle)
  };
}

function rotateX(point: { x: number; y: number; z: number }, angle: number) {
  return {
    x: point.x,
    y: point.y * Math.cos(angle) - point.z * Math.sin(angle),
    z: point.y * Math.sin(angle) + point.z * Math.cos(angle)
  };
}

function interpolateHorizonPoint(start: RotatedPoint, end: RotatedPoint): ProjectedPoint {
  const ratio = start.z / (start.z - end.z);
  return {
    x: start.x + (end.x - start.x) * ratio,
    y: start.y + (end.y - start.y) * ratio
  };
}

function pointsToSvgPath(points: ProjectedPoint[]): string {
  const [first, ...rest] = points;
  return `M${round(first.x)} ${round(first.y)} ${rest.map((point) => `L${round(point.x)} ${round(point.y)}`).join(" ")} Z`;
}

function pointsToOpenSvgPath(points: ProjectedPoint[]): string {
  const [first, ...rest] = points;
  return `M${round(first.x)} ${round(first.y)} ${rest.map((point) => `L${round(point.x)} ${round(point.y)}`).join(" ")}`;
}

function pointInPolygon(point: ProjectedPoint, polygon: ProjectedPoint[]): boolean {
  let inside = false;
  for (let index = 0, previousIndex = polygon.length - 1; index < polygon.length; previousIndex = index, index += 1) {
    const current = polygon[index];
    const previous = polygon[previousIndex];
    const crossesY = current.y > point.y !== previous.y > point.y;
    const intersectX = ((previous.x - current.x) * (point.y - current.y)) / (previous.y - current.y || Number.EPSILON) + current.x;
    if (crossesY && point.x < intersectX) inside = !inside;
  }
  return inside;
}

function dedupeAdjacentPoints(points: ProjectedPoint[]): ProjectedPoint[] {
  return points.filter((point, index) => {
    const previous = points[index - 1];
    return !previous || Math.hypot(point.x - previous.x, point.y - previous.y) > 0.5;
  });
}

function degreesToRadians(value: number): number {
  return (value * Math.PI) / 180;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeDegrees(value: number): number {
  if (value > 180) return normalizeDegrees(value - 360);
  if (value < -180) return normalizeDegrees(value + 360);
  return value;
}
