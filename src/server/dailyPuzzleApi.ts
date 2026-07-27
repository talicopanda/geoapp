import { fixtureAdjacency, fixtureCountries, fixtureDailyPuzzle } from "../shared/fixtures/dailyPuzzleFixture";
import type { DailyPuzzlePayload } from "../shared/domain/dailyPuzzle";

export function getTodayDailyPuzzlePayload(): DailyPuzzlePayload {
  return {
    puzzle: fixtureDailyPuzzle,
    countries: fixtureCountries,
    adjacency: fixtureAdjacency
  };
}
