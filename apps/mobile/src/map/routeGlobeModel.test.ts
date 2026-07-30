import { describe, expect, it } from "vitest";
import { countryGeometries, fixtureAdjacency, fixtureCountries, fixtureDailyPuzzle } from "@geoapp/game-data";
import { createState, submitGuess } from "@geoapp/game-engine";
import { buildRouteGlobeCameraFit, buildRouteGlobeCountries, coordinateToVector } from "./routeGlobeModel";

function fixtureState() {
  return createState({
    puzzle: fixtureDailyPuzzle,
    countries: fixtureCountries,
    adjacency: fixtureAdjacency,
    date: "2026-07-28"
  });
}

describe("route globe model", () => {
  it("starts by fitting the route endpoints", () => {
    const state = fixtureState();
    const countries = buildRouteGlobeCountries({ state, geometries: countryGeometries });
    const fit = buildRouteGlobeCameraFit({ state, countries });

    expect(fit.mode).toBe("visible-route-fit");
    expect(fit.angularSpan).toBeGreaterThan(0);
  });

  it("centers drawable countries from their geometry bounds", () => {
    const state = fixtureState();
    const countries = buildRouteGlobeCountries({ state, geometries: countryGeometries });
    const country = countries[0];
    const latitudes = country.fitCoordinates.map((coordinate) => coordinate.latitude);
    const longitudes = country.fitCoordinates.map((coordinate) => coordinate.longitude);

    expect(country.fitCoordinates.length).toBeGreaterThan(4);
    expect(country.coordinate.latitude).toBeCloseTo((Math.min(...latitudes) + Math.max(...latitudes)) / 2);
    expect(country.coordinate.longitude).toBeCloseTo((Math.min(...longitudes) + Math.max(...longitudes)) / 2);
  });

  it("keeps viable guesses camera eligible for visible route fit", () => {
    const state = submitGuess(fixtureState(), "Germany");
    const countries = buildRouteGlobeCountries({ state, geometries: countryGeometries });
    const germany = countries.find((country) => country.country.id === "germany");
    const fit = buildRouteGlobeCameraFit({ state, countries });

    expect(germany?.cameraEligible).toBe(true);
    expect(fit.mode).toBe("visible-route-fit");
  });

  it("draws stranded guesses without making them camera eligible", () => {
    const state = ["Germany", "Austria", "Hungary", "Romania", "Spain", "Poland", "Portugal"].reduce((current, guess) => submitGuess(current, guess), fixtureState());
    const countries = buildRouteGlobeCountries({ state, geometries: countryGeometries });
    const portugal = countries.find((country) => country.country.id === "portugal");
    const fit = buildRouteGlobeCameraFit({ state, countries });

    expect(portugal?.feedback).toBe("stranded");
    expect(portugal?.cameraEligible).toBe(false);
    expect(fit.mode).toBe("visible-route-fit");
  });

  it("supports user-initiated inspection of a non-camera-eligible guess", () => {
    const state = ["Germany", "Austria", "Hungary", "Romania", "Spain", "Poland", "Portugal"].reduce((current, guess) => submitGuess(current, guess), fixtureState());
    const countries = buildRouteGlobeCountries({ state, geometries: countryGeometries });
    const portugal = countries.find((country) => country.country.id === "portugal");
    const fit = buildRouteGlobeCameraFit({ state, countries, inspectionCountryId: "portugal" });

    expect(fit.mode).toBe("inspection-fit");
    expect(fit.center).toEqual(portugal?.coordinate);
    expect(fit.angularSpan).toBeGreaterThan(0);
  });

  it("builds globe countries for non-route guesses with bundled geometry", () => {
    const state = submitGuess(fixtureState(), "Brazil");
    const countries = buildRouteGlobeCountries({ state, geometries: countryGeometries });

    expect(countries.some((country) => country.country.id === "bra")).toBe(true);
  });

  it("keeps completed world-map backdrop countries out of camera fitting", () => {
    const state = ["Germany", "Austria", "Hungary", "Romania", "Bulgaria"].reduce((current, guess) => submitGuess(current, guess), fixtureState());
    const countries = buildRouteGlobeCountries({ state, geometries: countryGeometries });
    const brazil = countries.find((country) => country.country.id === "bra");
    const germany = countries.find((country) => country.country.id === "germany");

    expect(brazil).toMatchObject({
      feedback: "backdrop",
      cameraEligible: false
    });
    expect(germany).toMatchObject({
      feedback: "optimal",
      cameraEligible: true
    });
  });

  it("projects country coordinates onto a unit sphere", () => {
    const vector = coordinateToVector({ latitude: 0, longitude: 0 });

    expect(vector[0]).toBeCloseTo(0);
    expect(vector[1]).toBeCloseTo(0);
    expect(vector[2]).toBeCloseTo(1);
  });
});
