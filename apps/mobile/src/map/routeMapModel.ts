import type { Country, CountryGeometry, CountryId, RouteFeedback } from "@geoapp/contracts";
import type { DailyPuzzleState } from "@geoapp/game-engine";

export type RouteMapFeedback = RouteFeedback | "given" | "review";

export type RouteMapCountry = {
  country: Country;
  geometry: CountryGeometry;
  feedback: RouteMapFeedback;
  givenRole: "start" | "destination" | null;
  active: boolean;
  focused: boolean;
  tiny: boolean;
  accessibilityLabel: string;
};

export function buildRouteMapCountries(options: {
  state: DailyPuzzleState;
  geometries: CountryGeometry[];
  focusedCountryId?: CountryId | null;
}): RouteMapCountry[] {
  const countryById = new Map(options.state.countries.map((country) => [country.id, country]));
  const geometryById = new Map(options.geometries.map((geometry) => [geometry.countryId, geometry]));
  const guessById = new Map(options.state.attempt.guesses.map((guess) => [guess.countryId, guess]));
  const visibleIds = new Set<CountryId>([options.state.puzzle.startCountryId, options.state.puzzle.destinationCountryId]);
  options.state.attempt.guesses.forEach((guess) => visibleIds.add(guess.countryId));
  if (options.state.attempt.result?.status === "failed") {
    options.state.attempt.result.shortestRoute.forEach((countryId) => visibleIds.add(countryId));
  }

  return [...visibleIds]
    .map((countryId) => {
      const country = countryById.get(countryId);
      if (!country) return null;
      const geometry = geometryById.get(countryId);
      if (!geometry) return null;

      const guess = guessById.get(countryId);
      const feedback = guess?.routeFeedback ?? (options.state.attempt.result?.status === "failed" && options.state.attempt.result.shortestRoute.includes(countryId) ? "review" : "given");
      const givenRole = givenRoleFor(countryId, options.state);
      const active = guess?.active ?? true;

      return {
        country,
        geometry,
        feedback,
        givenRole,
        active,
        focused: options.focusedCountryId === countryId,
        tiny: geometry.tiny,
        accessibilityLabel: accessibilityLabel(country.name, feedback, givenRole, active, geometry.tiny)
      };
    })
    .filter((country): country is RouteMapCountry => Boolean(country));
}

function givenRoleFor(countryId: CountryId, state: DailyPuzzleState): RouteMapCountry["givenRole"] {
  if (countryId === state.puzzle.startCountryId) return "start";
  if (countryId === state.puzzle.destinationCountryId) return "destination";
  return null;
}

function accessibilityLabel(countryName: string, feedback: RouteMapFeedback, givenRole: RouteMapCountry["givenRole"], active: boolean, tiny: boolean): string {
  const status = feedback === "given" ? `${givenRole ?? "visible"} country` : feedback === "review" ? "revealed shortest route country" : `${feedback} route guess`;
  const activity = feedback === "given" || feedback === "review" ? "" : active ? ", active" : ", inactive";
  const affordance = tiny ? ", tiny country marker" : "";
  return `${countryName}, ${status}${activity}${affordance}`;
}
