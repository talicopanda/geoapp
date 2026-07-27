import type { AdjacencyList, Country, DailyPuzzle, DataVersion, HintConfig, ScoringConfig } from "@geoapp/contracts";

export const gameDataVersion: DataVersion = {
  countries: "fixture-countries-2026-07-27",
  adjacency: "fixture-adjacency-2026-07-27",
  assets: "fixture-assets-2026-07-27",
  scoring: "fixture-scoring-2026-07-27"
};

export const fixtureCountries: Country[] = [
  country("france", "France", "Paris", ["fr"]),
  country("germany", "Germany", "Berlin", ["deutschland"]),
  country("austria", "Austria", "Vienna"),
  country("hungary", "Hungary", "Budapest"),
  country("romania", "Romania", "Bucharest"),
  country("bulgaria", "Bulgaria", "Sofia"),
  country("turkey", "Turkey", "Ankara", ["turkiye"]),
  country("spain", "Spain", "Madrid"),
  country("portugal", "Portugal", "Lisbon"),
  country("poland", "Poland", "Warsaw"),
  country("ukraine", "Ukraine", "Kyiv"),
  country("georgia", "Georgia", "Tbilisi"),
  country("greece", "Greece", "Athens")
];

export const fixtureAdjacency: AdjacencyList = {
  france: ["germany", "spain"],
  germany: ["france", "austria", "poland"],
  austria: ["germany", "hungary"],
  hungary: ["austria", "romania"],
  romania: ["hungary", "bulgaria", "ukraine"],
  bulgaria: ["romania", "turkey", "greece"],
  turkey: ["bulgaria", "georgia"],
  spain: ["france", "portugal"],
  portugal: ["spain"],
  poland: ["germany", "ukraine"],
  ukraine: ["poland", "romania"],
  georgia: ["turkey"],
  greece: ["bulgaria"]
};

export const fixtureDailyPuzzle: DailyPuzzle = {
  id: "fixture-001",
  utcDate: "2026-07-27",
  startCountryId: "france",
  destinationCountryId: "turkey",
  shortestRouteLength: 5,
  guessLimit: 7
};

export const fixtureScoringConfig: ScoringConfig = {
  perfectScore: 100,
  routeEfficiencyWeight: 30,
  pathQualityWeight: 30,
  checkpointAccuracyWeight: 30,
  hintPenaltyWeight: 10
};

export const fixtureHintConfig: HintConfig = {
  outlinePenalty: 2,
  letterShapePenalty: 5,
  shortestPathPenalty: 10
};

function country(id: string, name: string, capital: string, aliases: string[] = []): Country {
  return {
    id,
    name,
    aliases,
    capital,
    routeEligible: true,
    endpointEligible: id !== "georgia",
    flagAssetKey: `flag:${id}`,
    geometryAssetKey: `geometry:${id}`
  };
}
