import { describe, expect, it } from "vitest";
import type { RouteGlobeCountry } from "./routeGlobeModel";
import { normalizeGlobeRotation, parsePathPolygons, pickProjectedCountry, projectCountry, sourcePointToCoordinate } from "./routeGlobeProjection";

const baseCountry: RouteGlobeCountry = {
  country: {
    id: "testland",
    name: "Testland",
    aliases: [],
    capital: "Test City",
    routeEligible: true,
    endpointEligible: true,
    flagAssetKey: "flag:testland",
    geometryAssetKey: "geometry:testland"
  },
  geometry: {
    countryId: "testland",
    assetKey: "geometry:testland",
    labelPoint: { x: 0, y: 0 },
    pathData: "M0 0 L1 0 L1 1 L0 1 Z",
    tiny: false
  },
  feedback: "optimal",
  givenRole: null,
  active: true,
  focused: false,
  tiny: false,
  accessibilityLabel: "Testland",
  coordinate: sourcePointToCoordinate({ x: 0.5, y: 0.5 }),
  fitCoordinates: [
    sourcePointToCoordinate({ x: 0, y: 0 }),
    sourcePointToCoordinate({ x: 1, y: 0 }),
    sourcePointToCoordinate({ x: 1, y: 1 }),
    sourcePointToCoordinate({ x: 0, y: 1 })
  ],
  markerRadius: 0.052,
  cameraEligible: true
};

describe("route globe projection", () => {
  it("parses multiple path polygons", () => {
    const polygons = parsePathPolygons("M0 0 L2 0 L2 2 Z M4 4 L5 4 L5 5 Z");

    expect(polygons).toHaveLength(2);
    expect(polygons[0]).toHaveLength(3);
    expect(polygons[1]).toHaveLength(3);
  });

  it("renders a country when only part of it is visible on the globe", () => {
    const country = {
      ...baseCountry,
      geometry: {
        ...baseCountry.geometry,
        pathData: "M320 10 L430 10 L430 30 L320 30 Z"
      }
    };
    const projected = projectCountry(country, { latitude: 0, longitude: 170 }, { width: 320, height: 320, zoom: 1 });

    expect(projected).not.toBeNull();
    expect(projected?.pathData).toContain("M");
    expect(projected?.polygons[0].length).toBeGreaterThanOrEqual(3);
  });

  it("does not render a country that is fully behind the globe", () => {
    const country = {
      ...baseCountry,
      geometry: {
        ...baseCountry.geometry,
        pathData: "M320 10 L330 10 L330 20 L320 20 Z"
      }
    };
    const projected = projectCountry(country, { latitude: 0, longitude: 0 }, { width: 320, height: 320, zoom: 1 });

    expect(projected).toBeNull();
  });

  it("hit tests visible projected country polygons", () => {
    const country = {
      countryId: "testland",
      focused: false,
      pathData: "M10 10 L30 10 L30 30 L10 30 Z",
      polygons: [[{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 30, y: 30 }, { x: 10, y: 30 }]]
    };

    expect(pickProjectedCountry({ x: 20, y: 20, countries: [country] })).toBe("testland");
    expect(pickProjectedCountry({ x: 40, y: 40, countries: [country] })).toBeNull();
  });

  it("normalizes vertical rotation instead of clamping before the poles", () => {
    expect(normalizeGlobeRotation({ latitude: 96, longitude: 0 }).latitude).toBe(96);
    expect(normalizeGlobeRotation({ latitude: 196, longitude: 0 }).latitude).toBe(-164);
    expect(normalizeGlobeRotation({ latitude: -196, longitude: 0 }).latitude).toBe(164);
  });
});
