import { describe, expect, it } from "vitest";
import { fixtureAdjacency, fixtureCountries, fixtureDailyPuzzle } from "@geoapp/game-data";
import { createState, deserializeAttempt, serializeAttempt, submitGuess } from "./index";

function createFixtureState() {
  return createState({
    puzzle: fixtureDailyPuzzle,
    countries: fixtureCountries,
    adjacency: fixtureAdjacency,
    date: "2026-07-27"
  });
}

function guessMany(guesses: string[]) {
  return guesses.reduce((state, guess) => submitGuess(state, guess), createFixtureState());
}

describe("Daily Puzzle skeleton", () => {
  it("exposes given countries and guess budget", () => {
    const state = createFixtureState();

    expect(state.puzzle.startCountryId).toBe("france");
    expect(state.puzzle.destinationCountryId).toBe("turkey");
    expect(state.puzzle.guessLimit).toBe(7);
  });

  it("records budget-consuming route guesses in attempt history", () => {
    const state = submitGuess(createFixtureState(), "Germany");

    expect(state.attempt.guesses).toHaveLength(1);
    expect(state.attempt.guesses[0]).toMatchObject({
      countryId: "germany",
      countryName: "Germany",
      active: true,
      routeStar: true
    });
  });

  it("ignores repeated guesses without consuming budget", () => {
    const state = guessMany(["Germany", "Germany"]);

    expect(state.attempt.guesses).toHaveLength(1);
    expect(state.attempt.message).toBe("Germany was already guessed.");
  });

  it("explains start and destination guesses without consuming budget", () => {
    const startGuess = submitGuess(createFixtureState(), "France");
    const destinationGuess = submitGuess(createFixtureState(), "Turkey");

    expect(startGuess.attempt.guesses).toHaveLength(0);
    expect(startGuess.attempt.message).toBe("France is the start country, so it is already on the map.");
    expect(destinationGuess.attempt.guesses).toHaveLength(0);
    expect(destinationGuess.attempt.message).toBe("Turkey is the destination. Connect a neighboring country to reach it.");
  });

  it("locks a completed Daily Attempt when the destination is connected", () => {
    const completed = guessMany(["Germany", "Austria", "Hungary", "Romania", "Bulgaria"]);
    const afterLock = submitGuess(completed, "Spain");

    expect(completed.attempt.status).toBe("completed");
    expect(afterLock.attempt.guesses).toHaveLength(5);
    expect(afterLock.attempt.message).toBe("Today's official attempt is locked.");
  });

  it("locks a failed Daily Attempt when the guess limit is exhausted", () => {
    const failed = guessMany(["Spain", "Portugal", "Poland", "Ukraine", "Georgia", "Greece", "Romania"]);
    const afterLock = submitGuess(failed, "Bulgaria");

    expect(failed.attempt.status).toBe("failed");
    expect(afterLock.attempt.guesses).toHaveLength(7);
    expect(afterLock.attempt.message).toBe("Today's official attempt is locked.");
  });

  it("serializes and deserializes attempts for Local Progress", () => {
    const state = submitGuess(createFixtureState(), "Germany");
    const restored = deserializeAttempt(serializeAttempt(state.attempt));

    expect(restored?.status).toBe("in-progress");
    expect(restored?.guesses[0]?.countryId).toBe("germany");
  });
});
