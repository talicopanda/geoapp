import { describe, expect, it } from "vitest";
import { countryGeometries, fixtureAdjacency, fixtureCountries, fixtureDailyPuzzle } from "@geoapp/game-data";
import { createState, submitGuess, submitRouteHint } from "@geoapp/game-engine";
import { buildRouteMapCountries } from "./routeMapModel";

function fixtureState() {
  return createState({
    puzzle: fixtureDailyPuzzle,
    countries: fixtureCountries,
    adjacency: fixtureAdjacency,
    date: "2026-07-28"
  });
}

describe("route map model", () => {
  it("initially shows only the start and destination countries", () => {
    const countries = buildRouteMapCountries({
      state: fixtureState(),
      geometries: countryGeometries
    });

    expect(countries.map((country) => country.country.id).sort()).toEqual(["france", "turkey"]);
    expect(countries.every((country) => country.geometry.pathData.startsWith("M"))).toBe(true);
    expect(countries.find((country) => country.country.id === "france")?.accessibilityLabel).toBe("France, start country");
    expect(countries.find((country) => country.country.id === "turkey")?.accessibilityLabel).toBe("Turkey, destination country");
  });

  it("reveals inactive guessed countries without treating them as active route progress", () => {
    const state = submitGuess(fixtureState(), "Romania");
    const romania = buildRouteMapCountries({ state, geometries: countryGeometries }).find((country) => country.country.id === "romania");

    expect(romania).toMatchObject({
      feedback: "optimal",
      active: false,
      accessibilityLabel: "Romania, optimal route guess, inactive"
    });
  });

  it("exposes route feedback and focus state for guessed countries", () => {
    const state = ["Spain", "Portugal"].reduce((current, guess) => submitGuess(current, guess), fixtureState());
    const portugal = buildRouteMapCountries({
      state,
      geometries: countryGeometries,
      focusedCountryId: "portugal"
    }).find((country) => country.country.id === "portugal");

    expect(portugal).toMatchObject({
      feedback: "viable",
      active: true,
      focused: true,
      geometry: expect.objectContaining({
        countryId: "portugal",
        pathData: expect.stringContaining("M")
      }),
      accessibilityLabel: "Portugal, viable route guess, active"
    });
  });

  it("uses Natural Earth geometry affordances for guessed countries", () => {
    const state = submitGuess(fixtureState(), "Georgia");
    const georgia = buildRouteMapCountries({ state, geometries: countryGeometries }).find((country) => country.country.id === "georgia");

    expect(georgia).toMatchObject({
      tiny: false,
      accessibilityLabel: "Georgia, viable route guess, inactive",
      geometry: expect.objectContaining({
        pathData: expect.stringContaining("M")
      })
    });
  });

  it("draws Italy when it has been guessed", () => {
    const state = submitGuess(fixtureState(), "Italy");
    const italy = buildRouteMapCountries({ state, geometries: countryGeometries }).find((country) => country.country.id === "ita");

    expect(italy).toMatchObject({
      country: expect.objectContaining({
        name: "Italy"
      }),
      geometry: expect.objectContaining({
        countryId: "ita",
        pathData: expect.stringContaining("M")
      })
    });
  });

  it("draws non-route countries when they have been guessed", () => {
    const state = submitGuess(fixtureState(), "Brazil");
    const brazil = buildRouteMapCountries({ state, geometries: countryGeometries }).find((country) => country.country.id === "bra");

    expect(brazil).toMatchObject({
      country: expect.objectContaining({
        name: "Brazil"
      }),
      geometry: expect.objectContaining({
        countryId: "bra",
        pathData: expect.stringContaining("M")
      })
    });
  });

  it("draws letter-shape hinted countries as partial clues without making them guesses", () => {
    const state = submitRouteHint(fixtureState(), "letter-shape");
    const countries = buildRouteMapCountries({ state, geometries: countryGeometries });
    const germany = countries.find((country) => country.country.id === "germany");

    expect(state.attempt.guesses).toHaveLength(0);
    expect(germany).toMatchObject({
      feedback: "letter-shape-hint",
      accessibilityLabel: "Germany, initial and shape hint country"
    });
  });

  it("draws outline hinted countries as outline-only clues", () => {
    const state = submitRouteHint(fixtureState(), "outline");
    const countries = buildRouteMapCountries({ state, geometries: countryGeometries });
    const germany = countries.find((country) => country.country.id === "germany");

    expect(germany).toMatchObject({
      feedback: "outline-hint",
      accessibilityLabel: "Germany, outline hint country"
    });
  });

  it("draws shortest-path hinted countries as full reveals", () => {
    const state = submitRouteHint(fixtureState(), "shortest-path");
    const countries = buildRouteMapCountries({ state, geometries: countryGeometries });
    const germany = countries.find((country) => country.country.id === "germany");

    expect(germany).toMatchObject({
      feedback: "hinted",
      accessibilityLabel: "Germany, revealed hinted country"
    });
  });

  it("reveals shortest route countries after a failed attempt enters review mode", () => {
    const state = ["Spain", "Portugal", "Poland", "Ukraine", "Georgia", "Greece", "Romania"].reduce((current, guess) => submitGuess(current, guess), fixtureState());
    const countries = buildRouteMapCountries({ state, geometries: countryGeometries });
    const bulgaria = countries.find((country) => country.country.id === "bulgaria");

    expect(state.attempt.status).toBe("failed");
    expect(countries.map((country) => country.country.id)).toEqual(expect.arrayContaining(["france", "germany", "austria", "hungary", "romania", "bulgaria", "turkey"]));
    expect(bulgaria).toMatchObject({
      feedback: "review",
      active: true,
      accessibilityLabel: "Bulgaria, revealed shortest route country"
    });
  });

  it("reveals the greyed world map behind highlighted guesses after route completion", () => {
    const state = ["Germany", "Austria", "Hungary", "Romania", "Bulgaria"].reduce((current, guess) => submitGuess(current, guess), fixtureState());
    const countries = buildRouteMapCountries({ state, geometries: countryGeometries });
    const germany = countries.find((country) => country.country.id === "germany");
    const brazil = countries.find((country) => country.country.id === "bra");
    const foregroundBrazil = countryGeometries.find((geometry) => geometry.countryId === "bra");

    expect(state.attempt.status).toBe("completed");
    expect(countries).toHaveLength(fixtureCountries.length);
    expect(germany).toMatchObject({
      feedback: "optimal",
      active: true,
      accessibilityLabel: "Germany, optimal route guess, active"
    });
    expect(brazil).toMatchObject({
      feedback: "backdrop",
      active: false,
      focused: false,
      accessibilityLabel: "Brazil, world map backdrop country"
    });
    expect(brazil?.geometry.pathData).toBe(foregroundBrazil?.pathData);
  });
});
