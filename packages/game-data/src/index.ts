import type { AdjacencyList, BorderPolicy, Country, DailyPlayPacket, DailyPuzzle, DailyScheduleEntry, DataVersion, HintConfig, ScoringConfig } from "@geoapp/contracts";
import { deriveConnectedComponents, shortestIntermediateRouteLength } from "./validation";

export { assertValidGameData, deriveConnectedComponents, shortestIntermediateRouteLength, validateGameData } from "./validation";

export const gameDataVersion: DataVersion = {
  countries: "countries-v1-2026-07-28",
  adjacency: "adjacency-v1-2026-07-28",
  assets: "assets-v1-2026-07-28",
  scoring: "scoring-v1-2026-07-28"
};

export const countries: Country[] = [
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

export const adjacency: AdjacencyList = {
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

export const borderPolicy: BorderPolicy = {
  landBordersOnly: true,
  excludedLinkTypes: ["sea crossing", "ferry", "bridge", "tunnel", "territory link"],
  documentedExceptions: []
};

export const dailySchedule: DailyScheduleEntry[] = [
  daily("daily-2026-07-28-01", "2026-07-28", "france", "turkey"),
  daily("daily-2026-07-29-02", "2026-07-29", "spain", "turkey"),
  daily("daily-2026-07-30-03", "2026-07-30", "portugal", "turkey"),
  daily("daily-2026-07-31-04", "2026-07-31", "germany", "turkey"),
  daily("daily-2026-08-01-05", "2026-08-01", "greece", "france"),
  daily("daily-2026-08-02-06", "2026-08-02", "greece", "spain"),
  daily("daily-2026-08-03-07", "2026-08-03", "greece", "portugal"),
  daily("daily-2026-08-04-08", "2026-08-04", "france", "greece"),
  daily("daily-2026-08-05-09", "2026-08-05", "spain", "greece"),
  daily("daily-2026-08-06-10", "2026-08-06", "portugal", "greece"),
  daily("daily-2026-08-07-11", "2026-08-07", "turkey", "france"),
  daily("daily-2026-08-08-12", "2026-08-08", "turkey", "spain"),
  daily("daily-2026-08-09-13", "2026-08-09", "turkey", "portugal"),
  daily("daily-2026-08-10-14", "2026-08-10", "turkey", "germany"),
  daily("daily-2026-08-11-15", "2026-08-11", "france", "turkey"),
  daily("daily-2026-08-12-16", "2026-08-12", "spain", "turkey"),
  daily("daily-2026-08-13-17", "2026-08-13", "portugal", "turkey"),
  daily("daily-2026-08-14-18", "2026-08-14", "germany", "turkey"),
  daily("daily-2026-08-15-19", "2026-08-15", "greece", "france"),
  daily("daily-2026-08-16-20", "2026-08-16", "greece", "spain"),
  daily("daily-2026-08-17-21", "2026-08-17", "greece", "portugal"),
  daily("daily-2026-08-18-22", "2026-08-18", "france", "greece"),
  daily("daily-2026-08-19-23", "2026-08-19", "spain", "greece"),
  daily("daily-2026-08-20-24", "2026-08-20", "portugal", "greece"),
  daily("daily-2026-08-21-25", "2026-08-21", "turkey", "france"),
  daily("daily-2026-08-22-26", "2026-08-22", "turkey", "spain"),
  daily("daily-2026-08-23-27", "2026-08-23", "turkey", "portugal"),
  daily("daily-2026-08-24-28", "2026-08-24", "turkey", "germany"),
  daily("daily-2026-08-25-29", "2026-08-25", "greece", "france"),
  daily("daily-2026-08-26-30", "2026-08-26", "spain", "turkey")
];

export const connectedComponents = deriveConnectedComponents(countries, adjacency);

export const fixtureDailyPuzzle = dailyPuzzleFromScheduleEntry(dailySchedule[0]);

export const scoringConfig: ScoringConfig = {
  perfectScore: 100,
  routeEfficiencyWeight: 30,
  pathQualityWeight: 30,
  checkpointAccuracyWeight: 30,
  hintPenaltyWeight: 10
};

export const hintConfig: HintConfig = {
  outlinePenalty: 2,
  letterShapePenalty: 5,
  shortestPathPenalty: 10
};

export const fixtureCountries = countries;
export const fixtureAdjacency = adjacency;
export const fixtureScoringConfig = scoringConfig;
export const fixtureHintConfig = hintConfig;

export function getDailyScheduleEntry(utcDate: string): DailyScheduleEntry | null {
  return dailySchedule.find((entry) => entry.utcDate === utcDate) ?? null;
}

export function dailyPuzzleFromScheduleEntry(entry: DailyScheduleEntry): DailyPuzzle {
  const shortestRouteLength = shortestIntermediateRouteLength(entry.startCountryId, entry.destinationCountryId, adjacency, countries);

  if (shortestRouteLength === null) {
    throw new Error(`Daily Schedule entry ${entry.id} has no land route.`);
  }

  return {
    ...entry,
    shortestRouteLength,
    guessLimit: Math.floor(shortestRouteLength * 1.5)
  };
}

export function getBundledDailyPlayPacket(now = new Date()): DailyPlayPacket {
  const utcDate = now.toISOString().slice(0, 10);
  const scheduleEntry = getDailyScheduleEntry(utcDate);

  if (!scheduleEntry) {
    throw new Error(`No Daily Puzzle is bundled for ${utcDate}.`);
  }

  return {
    puzzle: dailyPuzzleFromScheduleEntry(scheduleEntry),
    requiredDataVersion: gameDataVersion,
    scoring: scoringConfig,
    hints: hintConfig,
    publishedAt: now.toISOString()
  };
}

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

function daily(id: string, utcDate: string, startCountryId: string, destinationCountryId: string): DailyScheduleEntry {
  return {
    id,
    utcDate,
    startCountryId,
    destinationCountryId
  };
}
