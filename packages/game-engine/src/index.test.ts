import { describe, expect, it } from "vitest";
import { fixtureAdjacency, fixtureCountries, fixtureDailyPuzzle } from "@geoapp/game-data";
import {
  attemptCheckpointStars,
  capitalCheckpointOptions,
  createState,
  deserializeAttempt,
  flagCheckpointOptions,
  guessLimitFor,
  routeGuessStars,
  serializeAttempt,
  shortestCompletedRouteLength,
  shortestRouteForPuzzle,
  submitRouteHint,
  submitCapitalCheckpoint,
  submitFlagCheckpoint,
  submitGuess
} from "./index";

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
    expect(guessLimitFor({ ...state.puzzle, shortestRouteLength: 7, guessLimit: 999 })).toBe(10);
  });

  it("records budget-consuming route guesses in attempt history", () => {
    const state = submitGuess(createFixtureState(), "Germany");

    expect(state.attempt.guesses).toHaveLength(1);
    expect(state.attempt.guesses[0]).toMatchObject({
      countryId: "germany",
      countryName: "Germany",
      active: true,
      routeStar: true,
      routeFeedback: "optimal",
      deadEnd: false,
      flagCheckpoint: null,
      capitalCheckpoint: null
    });
    expect(state.attempt.result).toBeNull();
  });

  it("marks inactive guesses and retroactively activates them when they connect to the start network", () => {
    const inactive = submitGuess(createFixtureState(), "Romania");

    expect(inactive.attempt.guesses[0]).toMatchObject({
      countryId: "romania",
      active: false,
      routeStar: false,
      routeFeedback: "optimal"
    });

    const activated = ["Germany", "Austria", "Hungary"].reduce((state, guess) => submitGuess(state, guess), inactive);
    const romania = activated.attempt.guesses.find((guess) => guess.countryId === "romania");

    expect(romania).toMatchObject({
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
    expect(startGuess.attempt.message).toBe("The start country is already on the map.");
    expect(destinationGuess.attempt.guesses).toHaveLength(0);
    expect(destinationGuess.attempt.message).toBe("Connect a neighboring country to reach the destination.");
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

  it("marks viable guesses when a valid completion still exists within the guess limit", () => {
    const state = guessMany(["Spain", "Portugal"]);

    expect(state.attempt.guesses[0]).toMatchObject({
      countryId: "spain",
      routeFeedback: "viable",
      deadEnd: false
    });
    expect(state.attempt.guesses[1]).toMatchObject({
      countryId: "portugal",
      routeFeedback: "viable",
      deadEnd: false
    });
  });

  it("marks connected dead-end route guesses as stranded when no completion fits the remaining guess limit", () => {
    const state = guessMany(["Germany", "Austria", "Hungary", "Romania", "Spain", "Poland", "Portugal"]);
    const portugal = state.attempt.guesses.find((guess) => guess.countryId === "portugal");

    expect(portugal).toMatchObject({
      active: true,
      routeFeedback: "stranded",
      deadEnd: true
    });
  });

  it("accepts off-route countries from the full catalog and marks them stranded", () => {
    const state = submitGuess(createFixtureState(), "Brazil");

    expect(state.attempt.guesses[0]).toMatchObject({
      countryId: "bra",
      countryName: "Brazil",
      active: false,
      routeFeedback: "stranded",
      deadEnd: false
    });
  });

  it("serializes and deserializes attempts for Local Progress", () => {
    const state = submitGuess(createFixtureState(), "Germany");
    const restored = deserializeAttempt(serializeAttempt(state.attempt));

    expect(restored?.status).toBe("in-progress");
    expect(restored?.guesses[0]?.countryId).toBe("germany");
  });

  it("uses route hints once each in any order without consuming guesses", () => {
    const initial = createFixtureState();
    const shortestPathHint = submitRouteHint(initial, "shortest-path");
    const outlineHint = submitRouteHint(shortestPathHint, "outline");
    const repeat = submitRouteHint(outlineHint, "outline");

    expect(shortestPathHint.attempt.hints[0]).toMatchObject({
      kind: "shortest-path",
      countryIds: ["germany"],
      penalty: 10,
      firstLetter: null
    });
    expect(outlineHint.attempt.hints[1]).toMatchObject({
      kind: "outline",
      countryIds: expect.arrayContaining(["germany", "spain"]),
      penalty: 2,
      firstLetter: null
    });
    expect(outlineHint.attempt.guesses).toHaveLength(0);
    expect(repeat.attempt.hints).toHaveLength(2);
    expect(repeat.attempt.message).toBe("Outline hint is already used.");
  });

  it("reveals a useful next country shape and first letter", () => {
    const state = submitGuess(createFixtureState(), "Germany");
    const hinted = submitRouteHint(state, "letter-shape");

    expect(hinted.attempt.hints[0]).toEqual({
      kind: "letter-shape",
      countryIds: ["austria"],
      penalty: 5,
      firstLetter: "A"
    });
  });

  it("offers deterministic twenty-eight-option flag checkpoints for an active guess", () => {
    const state = submitGuess(createFixtureState(), "Germany");
    const options = flagCheckpointOptions(state, "germany");

    expect(options).toHaveLength(28);
    expect(options.some((country) => country.id === "germany")).toBe(true);
    expect(flagCheckpointOptions(state, "germany").map((country) => country.id)).toEqual(options.map((country) => country.id));
  });

  it("scores flag checkpoints once and reveals the answer", () => {
    const state = submitGuess(createFixtureState(), "Germany");
    const correct = submitFlagCheckpoint(state, "germany", "germany");
    const repeat = submitFlagCheckpoint(correct, "germany", "france");

    expect(correct.attempt.guesses[0].flagCheckpoint).toEqual({
      selectedCountryId: "germany",
      answerCountryId: "germany",
      correct: true,
      scored: true
    });
    expect(routeGuessStars(correct.attempt.guesses[0])).toBe(2);
    expect(repeat.attempt.guesses[0].flagCheckpoint?.selectedCountryId).toBe("germany");
    expect(repeat.attempt.message).toBe("Flag checkpoint is not available.");
  });

  it("blocks checkpoint attempts for inactive guesses until retroactive activation", () => {
    const inactive = submitGuess(createFixtureState(), "Romania");
    const blocked = submitCapitalCheckpoint(inactive, "romania", "Bucharest");
    const active = ["Germany", "Austria", "Hungary"].reduce((state, guess) => submitGuess(state, guess), inactive);
    const scored = submitCapitalCheckpoint(active, "romania", "Bucharest");

    expect(blocked.attempt.guesses[0].capitalCheckpoint).toBeNull();
    expect(blocked.attempt.message).toBe("Capital checkpoint is not available.");
    expect(scored.attempt.guesses.find((guess) => guess.countryId === "romania")?.capitalCheckpoint).toEqual({
      selectedCapital: "Bucharest",
      answerCapital: "Bucharest",
      correct: true,
      scored: true
    });
  });

  it("filters possible capital checkpoint answers across the world catalog", () => {
    const state = createFixtureState();

    expect(capitalCheckpointOptions(state, "buch")).toContain("Bucharest");
    expect(capitalCheckpointOptions(state, "xyz")).toEqual([]);
  });

  it("reveals the shortest route for the puzzle", () => {
    expect(shortestRouteForPuzzle(fixtureDailyPuzzle, fixtureAdjacency)).toEqual(["france", "germany", "austria", "hungary", "romania", "bulgaria", "turkey"]);
  });

  it("scores completed attempts with a percentage and breakdown", () => {
    const completed = guessMany(["Germany", "Austria", "Hungary", "Romania", "Bulgaria"]);

    expect(completed.attempt.status).toBe("completed");
    expect(completed.attempt.result).toMatchObject({
      status: "completed",
      puzzleScore: 70,
      shortestRoute: ["france", "germany", "austria", "hungary", "romania", "bulgaria", "turkey"],
      breakdown: {
        shortestRouteDelta: 0,
        shortestCompletedRouteLength: 5,
        shortestRouteLength: 5,
        totalGuesses: 5,
        checkpointStarsEarned: 0,
        checkpointStarsAvailable: 8
      }
    });
    expect(completed.attempt.result?.status === "completed" ? completed.attempt.result.breakdown.routeEfficiency.points : null).toBe(30);
    expect(completed.attempt.result?.status === "completed" ? completed.attempt.result.breakdown.pathQuality.points : null).toBe(30);
    expect(completed.attempt.result?.status === "completed" ? completed.attempt.result.breakdown.checkpointAccuracy.points : null).toBe(0);
    expect(shortestCompletedRouteLength(completed.attempt, completed.puzzle, completed.adjacency)).toBe(5);
  });

  it("applies route hint penalties to completed attempt scores", () => {
    const hinted = submitRouteHint(createFixtureState(), "outline");
    const completed = ["Germany", "Austria", "Hungary", "Romania", "Bulgaria"].reduce((state, guess) => submitGuess(state, guess), hinted);

    expect(completed.attempt.status).toBe("completed");
    expect(completed.attempt.result?.status === "completed" ? completed.attempt.result.breakdown.hintPenalty.points : null).toBe(2);
    expect(completed.attempt.result?.status === "completed" ? completed.attempt.result.puzzleScore : null).toBe(68);
  });

  it("awards a perfect score for an optimal route with all available checkpoint stars and no hints", () => {
    let state = createFixtureState();
    for (const guess of ["Germany", "Austria", "Hungary", "Romania"]) {
      state = submitGuess(state, guess);
      const country = state.attempt.guesses.at(-1);
      if (!country) throw new Error("Expected route guess");
      state = submitFlagCheckpoint(state, country.countryId, country.countryId);
      state = submitCapitalCheckpoint(state, country.countryId, fixtureCountries.find((item) => item.id === country.countryId)?.capital ?? "");
    }

    const completed = submitGuess(state, "Bulgaria");

    expect(completed.attempt.status).toBe("completed");
    expect(attemptCheckpointStars(completed.attempt)).toEqual({ earned: 8, available: 8 });
    expect(completed.attempt.result?.status === "completed" ? completed.attempt.result.puzzleScore : null).toBe(100);
  });

  it("summarizes failed attempts without awarding a puzzle score", () => {
    const failed = guessMany(["Spain", "Portugal", "Poland", "Ukraine", "Georgia", "Greece", "Romania"]);

    expect(failed.attempt.status).toBe("failed");
    expect(failed.attempt.result).toEqual({
      status: "failed",
      puzzleScore: null,
      shortestRoute: ["france", "germany", "austria", "hungary", "romania", "bulgaria", "turkey"],
      breakdown: {
        checkpointStarsEarned: 0,
        checkpointStarsAvailable: 4,
        shortestRouteLength: 5,
        totalGuesses: 7
      }
    });
  });

  it("stores review checkpoints after lock without changing the official score or stars", () => {
    const completed = guessMany(["Germany", "Austria", "Hungary", "Romania", "Bulgaria"]);
    const reviewed = submitFlagCheckpoint(completed, "germany", "germany");

    expect(reviewed.attempt.guesses[0].flagCheckpoint).toEqual({
      selectedCountryId: "germany",
      answerCountryId: "germany",
      correct: true,
      scored: false
    });
    expect(routeGuessStars(reviewed.attempt.guesses[0])).toBe(1);
    expect(reviewed.attempt.result).toEqual(completed.attempt.result);
  });
});
