import type { CountryId } from "@geoapp/contracts";
import type { DailyPuzzleState } from "@geoapp/game-engine";
import { buildRouteMapCountries, type RouteMapCountry } from "./routeMapModel";

export type GlobeCoordinate = {
  latitude: number;
  longitude: number;
};

export type RouteGlobeCountry = RouteMapCountry & {
  coordinate: GlobeCoordinate;
  fitCoordinates: GlobeCoordinate[];
  markerRadius: number;
  cameraEligible: boolean;
};

export type RouteGlobeCameraFit = {
  mode: "endpoint-fit" | "visible-route-fit" | "inspection-fit";
  center: GlobeCoordinate;
  angularSpan: number;
};

export function buildRouteGlobeCountries(options: Parameters<typeof buildRouteMapCountries>[0]): RouteGlobeCountry[] {
  return buildRouteMapCountries(options).map((country) => {
    const geometryCoordinates = coordinatesFromGeometryPath(country.geometry.pathData);
    return {
      ...country,
      coordinate: midpointCoordinate(geometryCoordinates) ?? coordinateFromStarterGeometry(country),
      fitCoordinates: geometryCoordinates,
      markerRadius: country.tiny ? 0.028 : 0.052,
      cameraEligible: country.feedback !== "backdrop" && (country.feedback === "given" || country.feedback !== "stranded")
    };
  });
}

export function buildRouteGlobeCameraFit(options: {
  state: DailyPuzzleState;
  countries: RouteGlobeCountry[];
  inspectionCountryId?: CountryId | null;
}): RouteGlobeCameraFit {
  const inspectedCountry = options.inspectionCountryId ? options.countries.find((country) => country.country.id === options.inspectionCountryId) : null;
  if (inspectedCountry) {
    const inspectionFit = requireFit(countryFitCoordinates(inspectedCountry));
    return {
      mode: "inspection-fit",
      ...inspectionFit
    };
  }

  const endpointCountries = requiredCountries(options.countries, [options.state.puzzle.startCountryId, options.state.puzzle.destinationCountryId]);
  const cameraEligibleCountries = options.countries.filter((country) => country.cameraEligible);
  const visibleRouteFit = fitCoordinates(cameraEligibleCountries.flatMap(countryFitCoordinates));

  if (visibleRouteFit && visibleRouteFit.angularSpan <= Math.PI * 0.8) {
    return {
      mode: "visible-route-fit",
      ...visibleRouteFit
    };
  }

  return {
    mode: "endpoint-fit",
    ...requireFit(endpointCountries.flatMap(countryFitCoordinates))
  };
}

export function coordinateToVector(coordinate: GlobeCoordinate): [number, number, number] {
  const latitude = degreesToRadians(coordinate.latitude);
  const longitude = degreesToRadians(coordinate.longitude);
  const cosLatitude = Math.cos(latitude);

  return [cosLatitude * Math.sin(longitude), Math.sin(latitude), cosLatitude * Math.cos(longitude)];
}

function coordinateFromStarterGeometry(country: RouteMapCountry): GlobeCoordinate {
  return {
    latitude: clamp(60 - country.geometry.labelPoint.y * 0.45, -85, 85),
    longitude: clamp(-12 + country.geometry.labelPoint.x * 0.48, -180, 180)
  };
}

function coordinatesFromGeometryPath(pathData: string): GlobeCoordinate[] {
  return [...pathData.matchAll(/[ML]\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)].map((match) =>
    sourcePointToCoordinate({
      x: Number(match[1]),
      y: Number(match[2])
    })
  );
}

function sourcePointToCoordinate(point: { x: number; y: number }): GlobeCoordinate {
  return {
    latitude: clamp(60 - point.y * 0.45, -85, 85),
    longitude: clamp(-12 + point.x * 0.48, -180, 180)
  };
}

function countryFitCoordinates(country: RouteGlobeCountry): GlobeCoordinate[] {
  return country.fitCoordinates.length > 0 ? country.fitCoordinates : [country.coordinate];
}

function requiredCountries(countries: RouteGlobeCountry[], countryIds: CountryId[]): RouteGlobeCountry[] {
  return countryIds.map((countryId) => {
    const country = countries.find((candidate) => candidate.country.id === countryId);
    if (!country) throw new Error(`Expected visible globe country ${countryId}.`);
    return country;
  });
}

function fitCoordinates(coordinates: GlobeCoordinate[]): Omit<RouteGlobeCameraFit, "mode"> | null {
  if (coordinates.length === 0) return null;
  const center = midpointCoordinate(coordinates);
  if (!center) return null;
  const centerVector = coordinateToVector(center);
  const vectors = coordinates.map(coordinateToVector);
  const angularSpan = Math.max(...vectors.map((vector) => angularDistance(centerVector, normalize(vector))));

  return {
    center,
    angularSpan
  };
}

function midpointCoordinate(coordinates: GlobeCoordinate[]): GlobeCoordinate | null {
  if (coordinates.length === 0) return null;
  const latitudes = coordinates.map((coordinate) => coordinate.latitude);
  const longitudes = coordinates.map((coordinate) => coordinate.longitude);
  return {
    latitude: (Math.min(...latitudes) + Math.max(...latitudes)) / 2,
    longitude: (Math.min(...longitudes) + Math.max(...longitudes)) / 2
  };
}

function requireFit(coordinates: GlobeCoordinate[]): Omit<RouteGlobeCameraFit, "mode"> {
  const fit = fitCoordinates(coordinates);
  if (!fit) throw new Error("Expected at least one coordinate.");
  return fit;
}

function angularDistance(a: [number, number, number], b: [number, number, number]): number {
  return Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
}

function normalize(vector: [number, number, number]): [number, number, number] {
  const length = Math.hypot(vector[0], vector[1], vector[2]);
  if (length === 0) return [0, 0, 1];
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

function degreesToRadians(value: number): number {
  return (value * Math.PI) / 180;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
