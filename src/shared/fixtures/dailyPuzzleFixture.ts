import type { AdjacencyList, Country, DailyPuzzle } from "../domain/dailyPuzzle";

export const fixtureCountries: Country[] = [
  { id: "france", name: "France", aliases: ["fr"] },
  { id: "germany", name: "Germany", aliases: ["deutschland"] },
  { id: "austria", name: "Austria", aliases: [] },
  { id: "hungary", name: "Hungary", aliases: [] },
  { id: "romania", name: "Romania", aliases: [] },
  { id: "bulgaria", name: "Bulgaria", aliases: [] },
  { id: "turkey", name: "Turkey", aliases: ["turkiye"] },
  { id: "spain", name: "Spain", aliases: [] },
  { id: "portugal", name: "Portugal", aliases: [] },
  { id: "poland", name: "Poland", aliases: [] },
  { id: "ukraine", name: "Ukraine", aliases: [] },
  { id: "georgia", name: "Georgia", aliases: [] },
  { id: "greece", name: "Greece", aliases: [] }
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
  startCountryId: "france",
  destinationCountryId: "turkey",
  shortestRouteLength: 5
};
