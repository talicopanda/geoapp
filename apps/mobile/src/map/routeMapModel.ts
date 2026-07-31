import type { Country, CountryGeometry, CountryId, RouteFeedback } from "@geoapp/contracts";
import type { DailyPuzzleState } from "@geoapp/game-engine";

export type RouteMapFeedback = RouteFeedback | "given" | "outline-hint" | "letter-shape-hint" | "hinted" | "review" | "backdrop";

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
  const finished = options.state.attempt.status !== "in-progress";
  const visibleIds = new Set<CountryId>([options.state.puzzle.startCountryId, options.state.puzzle.destinationCountryId]);
  options.state.attempt.guesses.forEach((guess) => visibleIds.add(guess.countryId));
  options.state.attempt.hints.forEach((hint) => hint.countryIds.forEach((countryId) => visibleIds.add(countryId)));
  if (options.state.attempt.result?.status === "failed") {
    options.state.attempt.result.shortestRoute.forEach((countryId) => visibleIds.add(countryId));
  }
  const renderIds = finished ? options.state.countries.map((country) => country.id) : [...visibleIds];

  return renderIds
    .map((countryId) => {
      const country = countryById.get(countryId);
      if (!country) return null;
      const visible = visibleIds.has(countryId);
      const geometry = geometryById.get(countryId);
      if (!geometry) return null;

      const guess = guessById.get(countryId);
      const feedback = visible ? feedbackForVisibleCountry(countryId, guess?.routeFeedback, options.state) : "backdrop";
      const givenRole = givenRoleFor(countryId, options.state);
      const active = guess?.active ?? true;
      const renderedGivenRole = visible ? givenRole : null;
      const renderedActive = visible ? active : false;

      return {
        country,
        geometry,
        feedback,
        givenRole: renderedGivenRole,
        active: renderedActive,
        focused: visible && options.focusedCountryId === countryId,
        tiny: geometry.tiny,
        accessibilityLabel: accessibilityLabel(country.name, feedback, renderedGivenRole, renderedActive, geometry.tiny)
      };
    })
    .filter((country): country is RouteMapCountry => Boolean(country));
}

function givenRoleFor(countryId: CountryId, state: DailyPuzzleState): RouteMapCountry["givenRole"] {
  if (countryId === state.puzzle.startCountryId) return "start";
  if (countryId === state.puzzle.destinationCountryId) return "destination";
  return null;
}

function feedbackForVisibleCountry(countryId: CountryId, routeFeedback: RouteFeedback | undefined, state: DailyPuzzleState): RouteMapFeedback {
  if (routeFeedback) return routeFeedback;
  if (state.attempt.result?.status === "failed" && state.attempt.result.shortestRoute.includes(countryId)) return "review";
  if (countryId === state.puzzle.startCountryId || countryId === state.puzzle.destinationCountryId) return "given";
  if (state.attempt.hints.some((hint) => hint.kind === "shortest-path" && hint.countryIds.includes(countryId))) return "hinted";
  if (state.attempt.hints.some((hint) => hint.kind === "letter-shape" && hint.countryIds.includes(countryId))) return "letter-shape-hint";
  if (state.attempt.hints.some((hint) => hint.kind === "outline" && hint.countryIds.includes(countryId))) return "outline-hint";
  return "given";
}

function accessibilityLabel(countryName: string, feedback: RouteMapFeedback, givenRole: RouteMapCountry["givenRole"], active: boolean, tiny: boolean): string {
  const status = feedback === "given" ? `${givenRole ?? "visible"} country` : feedback === "hinted" ? "revealed hinted country" : feedback === "letter-shape-hint" ? "initial and shape hint country" : feedback === "outline-hint" ? "outline hint country" : feedback === "review" ? "revealed shortest route country" : feedback === "backdrop" ? "world map backdrop country" : `${feedback} route guess`;
  const activity = feedback === "given" || feedback === "hinted" || feedback === "letter-shape-hint" || feedback === "outline-hint" || feedback === "review" || feedback === "backdrop" ? "" : active ? ", active" : ", inactive";
  const affordance = tiny ? ", tiny country marker" : "";
  return `${countryName}, ${status}${activity}${affordance}`;
}
