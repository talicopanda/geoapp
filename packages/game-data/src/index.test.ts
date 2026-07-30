import { describe, expect, it } from "vitest";
import {
  adjacency,
  borderPolicy,
  countries,
  countryBackdropGeometries,
  countryBackdropGeometrySource,
  countryGeometries,
  countryGeometrySource,
  dailySchedule,
  gameDataVersion,
  getDailyScheduleEntry,
  validateGameData,
  dailyPuzzleFromScheduleEntry,
  fixtureDailyPuzzle
} from "./index";
import type { AdjacencyList, Country, DailyScheduleEntry } from "@geoapp/contracts";

function validate(overrides: Partial<Parameters<typeof validateGameData>[0]> = {}) {
  return validateGameData({
    dataVersion: gameDataVersion,
    countries,
    adjacency,
    borderPolicy,
    dailySchedule,
    todayUtcDate: "2026-07-28",
    ...overrides
  });
}

describe("curated game data", () => {
  it("validates the bundled country records, adjacency list, connected components, and Daily Schedule", () => {
    const result = validate();

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.connectedComponents).toContainEqual(expect.arrayContaining(["france", "turkey", "greece"]));
  });

  it("keeps Country Select backed by the full UN Member State catalog instead of only route countries", () => {
    expect(countries).toHaveLength(193);
    expect(countries.find((country) => country.id === "bra")).toMatchObject({
      name: "Brazil",
      routeEligible: false,
      endpointEligible: false
    });
    expect(countries.find((country) => country.id === "france")).toMatchObject({
      name: "France",
      routeEligible: true,
      endpointEligible: true
    });
  });

  it("bundles Natural Earth geometry for every supported country", () => {
    expect(countryGeometrySource.name).toBe("Natural Earth Admin 0 Countries");
    expect(countryGeometrySource.scale).toBe("1:10m");
    expect(countryGeometrySource.simplificationTolerance).toBe(0.22);
    expect(countryGeometrySource.coordinatePrecision).toBe(1);
    expect(countryGeometries).toHaveLength(countries.length);
    expect(new Set(countryGeometries.map((geometry) => geometry.countryId))).toEqual(new Set(countries.map((country) => country.id)));
    expect(countryBackdropGeometrySource.simplificationTolerance).toBe(1.8);
    expect(countryBackdropGeometries).toHaveLength(countries.length);
    expect(new Set(countryBackdropGeometries.map((geometry) => geometry.countryId))).toEqual(new Set(countries.map((country) => country.id)));
  });

  it("keeps generated country geometries detailed enough for gameplay zoom levels", () => {
    const pathCommandCounts = countryGeometries.map((geometry) => (geometry.pathData.match(/[ML]/g) ?? []).length);
    const totalPathCommands = pathCommandCounts.reduce((sum, count) => sum + count, 0);
    const countByCountry = new Map(countryGeometries.map((geometry, index) => [geometry.countryId, pathCommandCounts[index]]));

    expect(totalPathCommands).toBeGreaterThan(30000);
    expect(countByCountry.get("ita")).toBeGreaterThan(150);
    expect(countByCountry.get("portugal")).toBeGreaterThan(80);
    expect(countByCountry.get("turkey")).toBeGreaterThan(120);
  });

  it("bundles a lighter geometry set for muted world-map backdrops", () => {
    const foregroundPathCommands = countryGeometries.reduce((sum, geometry) => sum + (geometry.pathData.match(/[ML]/g) ?? []).length, 0);
    const backdropPathCommands = countryBackdropGeometries.reduce((sum, geometry) => sum + (geometry.pathData.match(/[ML]/g) ?? []).length, 0);
    const foregroundBrazil = countryGeometries.find((geometry) => geometry.countryId === "bra");
    const backdropBrazil = countryBackdropGeometries.find((geometry) => geometry.countryId === "bra");

    expect(backdropPathCommands).toBeLessThan(foregroundPathCommands * 0.5);
    expect((backdropBrazil?.pathData.match(/[ML]/g) ?? []).length).toBeLessThan((foregroundBrazil?.pathData.match(/[ML]/g) ?? []).length * 0.5);
  });

  it("serves scheduled puzzle metadata with a computed route length and guess limit", () => {
    const entry = getDailyScheduleEntry("2026-07-28");
    expect(entry).not.toBeNull();

    const puzzle = dailyPuzzleFromScheduleEntry(entry as DailyScheduleEntry);

    expect(puzzle).toEqual(fixtureDailyPuzzle);
    expect(puzzle.shortestRouteLength).toBe(5);
    expect(puzzle.guessLimit).toBe(7);
  });

  it("fails clearly when adjacency references an unknown country", () => {
    const result = validate({
      adjacency: {
        ...adjacency,
        france: [...adjacency.france, "atlantis"]
      }
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Adjacency for france references unknown neighbor atlantis.");
  });

  it("fails clearly when adjacency is not symmetric", () => {
    const asymmetricAdjacency: AdjacencyList = {
      ...adjacency,
      germany: adjacency.germany.filter((countryId) => countryId !== "france")
    };

    const result = validate({ adjacency: asymmetricAdjacency });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Adjacency is not symmetric between france and germany.");
  });

  it("fails clearly when there are fewer than 30 future UTC puzzles", () => {
    const result = validate({
      dailySchedule: dailySchedule.slice(0, 29)
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Daily Schedule must include at least 30 UTC puzzles from 2026-07-28; found 29.");
  });

  it("fails clearly when border policy exclusions are not documented", () => {
    const result = validate({
      borderPolicy: {
        ...borderPolicy,
        excludedLinkTypes: ["ferry", "bridge", "tunnel", "territory link"]
      }
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Border Policy must explicitly exclude sea crossing.");
  });

  it("fails clearly when a scheduled endpoint is not endpoint-eligible", () => {
    const result = validate({
      dailySchedule: [
        {
          ...dailySchedule[0],
          destinationCountryId: "georgia"
        },
        ...dailySchedule.slice(1)
      ]
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Daily Schedule entry daily-2026-07-28-01 uses non-endpoint destination country georgia.");
  });

  it("fails clearly when scheduled endpoints are from different connected components", () => {
    const islandCountry: Country = {
      id: "iceland",
      name: "Iceland",
      aliases: [],
      capital: "Reykjavik",
      routeEligible: true,
      endpointEligible: true,
      flagAssetKey: "flag:iceland",
      geometryAssetKey: "geometry:iceland"
    };

    const result = validate({
      countries: [...countries, islandCountry],
      adjacency: {
        ...adjacency,
        iceland: []
      },
      dailySchedule: [
        {
          ...dailySchedule[0],
          destinationCountryId: "iceland"
        },
        ...dailySchedule.slice(1)
      ]
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Daily Schedule entry daily-2026-07-28-01 uses countries from different connected components.");
  });

  it("fails clearly when a scheduled pair has a shortest route outside the curated 4-9 range", () => {
    const result = validate({
      dailySchedule: [
        {
          ...dailySchedule[0],
          startCountryId: "france",
          destinationCountryId: "germany"
        },
        ...dailySchedule.slice(1)
      ]
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Daily Schedule entry daily-2026-07-28-01 has shortest route length 0; expected 4-9.");
  });

  it("validates scheduled route length against route-eligible countries only", () => {
    const result = validate({
      countries: countries.map((country) => (country.id === "bulgaria" ? { ...country, routeEligible: false } : country))
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Daily Schedule entry daily-2026-07-28-01 uses countries from different connected components.");
  });
});
