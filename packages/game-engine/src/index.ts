import type { AdjacencyList, Country, CountryId, DailyAttempt, DailyAttemptResult, DailyPuzzle, HintConfig, RouteFeedback, RouteGuess, RouteHintKind, RouteHintUse, ScoreBreakdown, ScoringConfig } from "@geoapp/contracts";

export type DailyPuzzleState = {
  puzzle: DailyPuzzle;
  countries: Country[];
  adjacency: AdjacencyList;
  scoring: ScoringConfig;
  hints: HintConfig;
  attempt: DailyAttempt;
};

export type CreateStateOptions = {
  puzzle: DailyPuzzle;
  countries: Country[];
  adjacency: AdjacencyList;
  scoring?: ScoringConfig;
  hints?: HintConfig;
  attempt?: DailyAttempt | null;
  date?: string;
};

const defaultScoringConfig: ScoringConfig = {
  perfectScore: 100,
  routeEfficiencyWeight: 30,
  pathQualityWeight: 30,
  checkpointAccuracyWeight: 30,
  hintPenaltyWeight: 10
};

const defaultHintConfig: HintConfig = {
  outlinePenalty: 2,
  letterShapePenalty: 5,
  shortestPathPenalty: 10
};

export function createState(options: CreateStateOptions): DailyPuzzleState {
  const puzzle = withComputedGuessLimit(options.puzzle);
  const scoring = options.scoring ?? defaultScoringConfig;
  const hints = options.hints ?? defaultHintConfig;
  const attempt = options.attempt
    ? cloneAttempt(options.attempt)
    : createAttempt({
        puzzle,
        date: options.date
      });
  recomputeRouteState(attempt, puzzle, options.adjacency);
  if (attempt.status !== "in-progress" && !attempt.result) {
    attempt.result = createAttemptResult(attempt, puzzle, options.adjacency, scoring);
  }

  return {
    puzzle,
    countries: options.countries,
    adjacency: options.adjacency,
    scoring,
    hints,
    attempt
  };
}

export function createAttempt(options: { puzzle: DailyPuzzle; date?: string }): DailyAttempt {
  return {
    puzzleId: options.puzzle.id,
    date: options.date ?? utcDateKey(),
    status: "in-progress",
    guesses: [],
    hints: [],
    message: "Build a land-connected network from start to destination.",
    result: null
  };
}

export function submitGuess(state: DailyPuzzleState, rawGuess: string): DailyPuzzleState {
  const puzzle = withComputedGuessLimit(state.puzzle);
  const currentState = { ...state, puzzle };
  const attempt = cloneAttempt(state.attempt);

  if (attempt.status !== "in-progress") {
    return withAttempt(currentState, {
      ...attempt,
      message: "Today's official attempt is locked."
    });
  }

  const country = findCountry(state.countries, rawGuess);

  if (!country) {
    return withAttempt(currentState, {
      ...attempt,
      message: "Choose a country from the list."
    });
  }

  if (country.id === puzzle.startCountryId) {
    return withAttempt(currentState, {
      ...attempt,
      message: "The start country is already on the map."
    });
  }

  if (country.id === puzzle.destinationCountryId) {
    return withAttempt(currentState, {
      ...attempt,
      message: "Connect a neighboring country to reach the destination."
    });
  }

  const alreadyGuessed = attempt.guesses.some((guess) => guess.countryId === country.id);

  if (alreadyGuessed) {
    return withAttempt(currentState, {
      ...attempt,
      message: `${country.name} was already guessed.`
    });
  }

  attempt.guesses.push({
    countryId: country.id,
    countryName: country.name,
    consumesGuess: true,
    active: false,
    routeStar: false,
    routeFeedback: "stranded",
    deadEnd: false,
    flagCheckpoint: null,
    capitalCheckpoint: null
  });

  recomputeRouteState(attempt, puzzle, state.adjacency);

  const used = budgetConsumingGuesses(attempt).length;

  if (isDestinationConnected(attempt, puzzle, state.adjacency)) {
    attempt.status = "completed";
    attempt.result = createAttemptResult(attempt, puzzle, state.adjacency, currentState.scoring);
    return withAttempt(currentState, {
      ...attempt,
      message: "Route complete. Today's official attempt is locked."
    });
  }

  if (used >= puzzle.guessLimit) {
    attempt.status = "failed";
    attempt.result = createAttemptResult(attempt, puzzle, state.adjacency, currentState.scoring);
    return withAttempt(currentState, {
      ...attempt,
      message: "Guess limit reached. Today's official attempt is locked."
    });
  }

  return withAttempt(currentState, {
    ...attempt,
    message: `${country.name} added to the map.`
  });
}

export function utcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function guessLimitFor(puzzle: DailyPuzzle): number {
  return Math.floor(puzzle.shortestRouteLength * 1.5);
}

export function visibleCountries(state: DailyPuzzleState): Country[] {
  const ids = new Set<CountryId>([state.puzzle.startCountryId, state.puzzle.destinationCountryId]);
  state.attempt.guesses.forEach((guess) => ids.add(guess.countryId));
  return [...ids].map((id) => countryById(state.countries, id)).filter((country): country is Country => Boolean(country));
}

export function routeGuessStars(guess: RouteGuess): number {
  return [guess.routeStar, guess.flagCheckpoint?.correct && guess.flagCheckpoint.scored, guess.capitalCheckpoint?.correct && guess.capitalCheckpoint.scored].filter(Boolean).length;
}

export function attemptCheckpointStars(attempt: DailyAttempt): { earned: number; available: number } {
  const finalBudgetGuess = attempt.status === "in-progress" ? null : attempt.guesses.filter((guess) => guess.consumesGuess).at(-1)?.countryId ?? null;
  const activeGuesses = attempt.guesses.filter((guess) => guess.active && guess.countryId !== finalBudgetGuess);
  const earned = activeGuesses.reduce((total, guess) => {
    return total + (guess.flagCheckpoint?.correct && guess.flagCheckpoint.scored ? 1 : 0) + (guess.capitalCheckpoint?.correct && guess.capitalCheckpoint.scored ? 1 : 0);
  }, 0);

  return {
    earned,
    available: activeGuesses.length * 2
  };
}

export function shortestRouteForPuzzle(puzzle: DailyPuzzle, adjacency: AdjacencyList): CountryId[] {
  return shortestPath(puzzle.startCountryId, puzzle.destinationCountryId, adjacency) ?? [puzzle.startCountryId, puzzle.destinationCountryId];
}

export function shortestCompletedRouteLength(attempt: DailyAttempt, puzzle: DailyPuzzle, adjacency: AdjacencyList): number | null {
  const route = shortestCompletedRoute(attempt, puzzle, adjacency);
  return route ? route.length - 2 : null;
}

export function submitRouteHint(state: DailyPuzzleState, kind: RouteHintKind): DailyPuzzleState {
  const attempt = cloneAttempt(state.attempt);

  if (attempt.status !== "in-progress") {
    return withAttempt(state, {
      ...attempt,
      message: "Today's official attempt is locked."
    });
  }

  if (attempt.hints.some((hint) => hint.kind === kind)) {
    return withAttempt(state, {
      ...attempt,
      message: `${routeHintLabel(kind)} hint is already used.`
    });
  }

  const hint = routeHintUse(state, attempt, kind);
  attempt.hints.push(hint);

  return withAttempt(state, {
    ...attempt,
    message: routeHintMessage(state, hint)
  });
}

export function flagCheckpointOptions(state: DailyPuzzleState, countryId: CountryId): Country[] {
  const answer = countryById(state.countries, countryId);
  if (!answer) return [];

  const distractors = state.countries
    .filter((country) => country.id !== countryId)
    .sort((left, right) => deterministicRank(`${countryId}:${left.id}`) - deterministicRank(`${countryId}:${right.id}`))
    .slice(0, 27);

  return [answer, ...distractors].sort((left, right) => deterministicRank(`${countryId}:option:${left.id}`) - deterministicRank(`${countryId}:option:${right.id}`));
}

export function capitalCheckpointOptions(state: DailyPuzzleState, query: string): string[] {
  const normalizedQuery = normalize(query);
  return state.countries
    .map((country) => country.capital)
    .filter((capital, index, capitals) => capitals.indexOf(capital) === index)
    .filter((capital) => normalize(capital).includes(normalizedQuery))
    .sort((left, right) => left.localeCompare(right))
    .slice(0, 12);
}

export function submitFlagCheckpoint(state: DailyPuzzleState, countryId: CountryId, selectedCountryId: CountryId): DailyPuzzleState {
  const attempt = cloneAttempt(state.attempt);
  const guess = attempt.guesses.find((candidate) => candidate.countryId === countryId);
  const selectedCountry = countryById(state.countries, selectedCountryId);

  if (!guess || !guess.active || guess.flagCheckpoint || !selectedCountry) {
    return withAttempt(state, {
      ...attempt,
      message: "Flag checkpoint is not available."
    });
  }

  guess.flagCheckpoint = {
    selectedCountryId,
    answerCountryId: countryId,
    correct: selectedCountryId === countryId,
    scored: attempt.status === "in-progress"
  };

  return withAttempt(state, {
    ...attempt,
    message: guess.flagCheckpoint.correct ? `Correct flag for ${guess.countryName}.` : `${guess.countryName}'s flag revealed.`
  });
}

export function submitCapitalCheckpoint(state: DailyPuzzleState, countryId: CountryId, selectedCapital: string): DailyPuzzleState {
  const attempt = cloneAttempt(state.attempt);
  const guess = attempt.guesses.find((candidate) => candidate.countryId === countryId);
  const answerCountry = countryById(state.countries, countryId);

  if (!guess || !guess.active || guess.capitalCheckpoint || !answerCountry) {
    return withAttempt(state, {
      ...attempt,
      message: "Capital checkpoint is not available."
    });
  }

  guess.capitalCheckpoint = {
    selectedCapital,
    answerCapital: answerCountry.capital,
    correct: normalize(selectedCapital) === normalize(answerCountry.capital),
    scored: attempt.status === "in-progress"
  };

  return withAttempt(state, {
    ...attempt,
    message: guess.capitalCheckpoint.correct ? `Correct capital for ${guess.countryName}.` : `${guess.countryName}'s capital revealed.`
  });
}

export function findCountry(countries: Country[], query: string): Country | null {
  const normalized = normalize(query);
  if (!normalized) return null;

  return (
    countries.find((country) => {
      return normalize(country.name) === normalized || country.id === normalized || country.aliases.some((alias) => normalize(alias) === normalized);
    }) ?? null
  );
}

export function serializeAttempt(attempt: DailyAttempt): string {
  return JSON.stringify(attempt);
}

export function deserializeAttempt(serialized: string | null): DailyAttempt | null {
  if (!serialized) return null;

  try {
    const parsed: unknown = JSON.parse(serialized);
    if (!isSerializedAttempt(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function budgetConsumingGuesses(attempt: DailyAttempt): RouteGuess[] {
  return attempt.guesses.filter((guess) => guess.consumesGuess);
}

function recomputeRouteState(attempt: DailyAttempt, puzzle: DailyPuzzle, adjacency: AdjacencyList): void {
  const guessedIds = new Set(attempt.guesses.map((guess) => guess.countryId));
  const frontier = [puzzle.startCountryId];
  const active = new Set<CountryId>();

  attempt.guesses.forEach((guess) => {
    guess.active = false;
  });

  while (frontier.length > 0) {
    const current = frontier.shift();
    if (!current) continue;

    for (const neighbor of neighborsOf(adjacency, current)) {
      if (guessedIds.has(neighbor) && !active.has(neighbor)) {
        active.add(neighbor);
        frontier.push(neighbor);
      }
    }
  }

  attempt.guesses.forEach((guess) => {
    if (active.has(guess.countryId)) {
      guess.active = true;
      guess.routeStar = true;
    }
  });

  const activeNetwork = new Set<CountryId>([puzzle.startCountryId, ...attempt.guesses.filter((guess) => guess.active).map((guess) => guess.countryId)]);
  const canComplete = canCompleteWithinGuessLimit({
    activeNetwork,
    guessedIds,
    usedGuesses: budgetConsumingGuesses(attempt).length,
    puzzle,
    adjacency
  });

  attempt.guesses.forEach((guess) => {
    guess.routeFeedback = routeFeedbackForGuess(guess.countryId, canComplete, puzzle, adjacency);
    guess.deadEnd = guess.active && guess.routeFeedback === "stranded" && !isDestinationConnected(attempt, puzzle, adjacency);
  });
}

function isDestinationConnected(attempt: DailyAttempt, puzzle: DailyPuzzle, adjacency: AdjacencyList): boolean {
  return (
    neighborsOf(adjacency, puzzle.startCountryId).includes(puzzle.destinationCountryId) ||
    attempt.guesses.some((guess) => guess.active && neighborsOf(adjacency, guess.countryId).includes(puzzle.destinationCountryId))
  );
}

function createAttemptResult(attempt: DailyAttempt, puzzle: DailyPuzzle, adjacency: AdjacencyList, scoring: ScoringConfig): DailyAttemptResult {
  const shortestRoute = shortestRouteForPuzzle(puzzle, adjacency);
  const checkpointStars = attemptCheckpointStars(attempt);

  if (attempt.status === "failed") {
    return {
      status: "failed",
      puzzleScore: null,
      shortestRoute,
      breakdown: {
        checkpointStarsEarned: checkpointStars.earned,
        checkpointStarsAvailable: checkpointStars.available,
        shortestRouteLength: puzzle.shortestRouteLength,
        totalGuesses: budgetConsumingGuesses(attempt).length
      }
    };
  }

  const breakdown = createScoreBreakdown(attempt, puzzle, adjacency, scoring, checkpointStars);
  return {
    status: "completed",
    puzzleScore: Math.max(
      0,
      Math.min(
        scoring.perfectScore,
        Math.round(breakdown.routeEfficiency.points + breakdown.pathQuality.points + breakdown.checkpointAccuracy.points - breakdown.hintPenalty.points + scoring.hintPenaltyWeight)
      )
    ),
    shortestRoute,
    breakdown
  };
}

function createScoreBreakdown(
  attempt: DailyAttempt,
  puzzle: DailyPuzzle,
  adjacency: AdjacencyList,
  scoring: ScoringConfig,
  checkpointStars: { earned: number; available: number }
): ScoreBreakdown {
  const totalGuesses = budgetConsumingGuesses(attempt).length;
  const shortestCompletedLength = shortestCompletedRouteLength(attempt, puzzle, adjacency);
  const routeEfficiencyPercent = totalGuesses === 0 ? 0 : boundedPercent(puzzle.shortestRouteLength / totalGuesses);
  const pathQualityPercent = shortestCompletedLength === null ? 0 : boundedPercent(puzzle.shortestRouteLength / shortestCompletedLength);
  const checkpointAccuracyPercent = checkpointStars.available === 0 ? 100 : boundedPercent(checkpointStars.earned / checkpointStars.available);
  const hintPenaltyPoints = attempt.hints.reduce((total, hint) => total + hint.penalty, 0);

  return {
    routeEfficiency: scoreComponent("Route Efficiency", routeEfficiencyPercent, scoring.routeEfficiencyWeight),
    pathQuality: scoreComponent("Path Quality", pathQualityPercent, scoring.pathQualityWeight),
    checkpointAccuracy: scoreComponent("Checkpoint Accuracy", checkpointAccuracyPercent, scoring.checkpointAccuracyWeight),
    hintPenalty: {
      label: "Hint Penalty",
      points: hintPenaltyPoints
    },
    shortestRouteDelta: shortestCompletedLength === null ? 0 : shortestCompletedLength - puzzle.shortestRouteLength,
    shortestCompletedRouteLength: shortestCompletedLength,
    shortestRouteLength: puzzle.shortestRouteLength,
    totalGuesses,
    checkpointStarsEarned: checkpointStars.earned,
    checkpointStarsAvailable: checkpointStars.available
  };
}

function scoreComponent(label: string, percent: number, maxPoints: number): ScoreBreakdown["routeEfficiency"] {
  return {
    label,
    percent,
    maxPoints,
    points: Math.round((percent / 100) * maxPoints)
  };
}

function boundedPercent(ratio: number): number {
  return Math.round(Math.max(0, Math.min(1, ratio)) * 100);
}

function shortestCompletedRoute(attempt: DailyAttempt, puzzle: DailyPuzzle, adjacency: AdjacencyList): CountryId[] | null {
  const allowed = new Set<CountryId>([puzzle.startCountryId, puzzle.destinationCountryId, ...attempt.guesses.filter((guess) => guess.active).map((guess) => guess.countryId)]);
  return shortestPath(puzzle.startCountryId, puzzle.destinationCountryId, adjacency, allowed);
}

function routeHintUse(state: DailyPuzzleState, attempt: DailyAttempt, kind: RouteHintKind): RouteHintUse {
  const countryIds = kind === "outline" ? outlineHintCountryIds(attempt, state.puzzle, state.adjacency) : nextUsefulCountryIds(attempt, state.puzzle, state.adjacency);
  const firstCountry = countryIds[0] ? countryById(state.countries, countryIds[0]) : null;

  return {
    kind,
    countryIds,
    penalty: routeHintPenalty(kind, state.hints),
    firstLetter: kind === "letter-shape" && firstCountry ? firstCountry.name[0].toUpperCase() : null
  };
}

function routeHintPenalty(kind: RouteHintKind, hints: HintConfig): number {
  if (kind === "outline") return hints.outlinePenalty;
  if (kind === "letter-shape") return hints.letterShapePenalty;
  return hints.shortestPathPenalty;
}

function routeHintLabel(kind: RouteHintKind): string {
  if (kind === "outline") return "Outline";
  if (kind === "letter-shape") return "Letter shape";
  return "Shortest path";
}

function routeHintMessage(state: DailyPuzzleState, hint: RouteHintUse): string {
  const country = hint.countryIds[0] ? countryById(state.countries, hint.countryIds[0]) : null;
  if (hint.kind === "outline") return "Nearby outlines revealed.";
  if (hint.kind === "letter-shape") return country ? `${country.name}'s shape and first letter revealed.` : "No next country hint is available.";
  return country ? `${country.name} revealed from a shortest path.` : "No shortest path hint is available.";
}

function outlineHintCountryIds(attempt: DailyAttempt, puzzle: DailyPuzzle, adjacency: AdjacencyList): CountryId[] {
  const guessedIds = new Set(attempt.guesses.map((guess) => guess.countryId));
  const activeNetwork = activeNetworkIds(attempt, puzzle);
  const revealedIds = new Set<CountryId>([puzzle.startCountryId, puzzle.destinationCountryId, ...guessedIds]);
  return [...activeNetwork]
    .flatMap((countryId) => neighborsOf(adjacency, countryId))
    .filter((countryId, index, countryIds) => !revealedIds.has(countryId) && countryIds.indexOf(countryId) === index)
    .sort();
}

function nextUsefulCountryIds(attempt: DailyAttempt, puzzle: DailyPuzzle, adjacency: AdjacencyList): CountryId[] {
  const guessedIds = new Set(attempt.guesses.map((guess) => guess.countryId));
  const activeNetwork = activeNetworkIds(attempt, puzzle);
  const path = shortestPathFromAny([...activeNetwork], puzzle.destinationCountryId, adjacency);
  const nextCountryId = path?.find((countryId) => countryId !== puzzle.startCountryId && countryId !== puzzle.destinationCountryId && !guessedIds.has(countryId));
  return nextCountryId ? [nextCountryId] : [];
}

function activeNetworkIds(attempt: DailyAttempt, puzzle: DailyPuzzle): Set<CountryId> {
  return new Set<CountryId>([puzzle.startCountryId, ...attempt.guesses.filter((guess) => guess.active).map((guess) => guess.countryId)]);
}

function shortestPath(startCountryId: CountryId, destinationCountryId: CountryId, adjacency: AdjacencyList, allowedCountryIds?: Set<CountryId>): CountryId[] | null {
  const queue: CountryId[] = [startCountryId];
  const previous = new Map<CountryId, CountryId | null>([[startCountryId, null]]);

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;

    if (current === destinationCountryId) {
      return rebuildPath(destinationCountryId, previous);
    }

    for (const neighbor of neighborsOf(adjacency, current)) {
      if (allowedCountryIds && !allowedCountryIds.has(neighbor)) continue;
      if (previous.has(neighbor)) continue;
      previous.set(neighbor, current);
      queue.push(neighbor);
    }
  }

  return null;
}

function shortestPathFromAny(startCountryIds: CountryId[], destinationCountryId: CountryId, adjacency: AdjacencyList): CountryId[] | null {
  const queue: CountryId[] = [...startCountryIds];
  const previous = new Map<CountryId, CountryId | null>();
  startCountryIds.forEach((countryId) => previous.set(countryId, null));

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;

    if (current === destinationCountryId || neighborsOf(adjacency, current).includes(destinationCountryId)) {
      return rebuildPath(current, previous);
    }

    for (const neighbor of neighborsOf(adjacency, current)) {
      if (previous.has(neighbor)) continue;
      previous.set(neighbor, current);
      queue.push(neighbor);
    }
  }

  return null;
}

function rebuildPath(destinationCountryId: CountryId, previous: Map<CountryId, CountryId | null>): CountryId[] {
  const path: CountryId[] = [];
  let current: CountryId | null = destinationCountryId;

  while (current) {
    path.unshift(current);
    current = previous.get(current) ?? null;
  }

  return path;
}

function neighborsOf(adjacency: AdjacencyList, countryId: CountryId): CountryId[] {
  return adjacency[countryId] ?? [];
}

function countryById(countries: Country[], id: CountryId): Country | null {
  return countries.find((country) => country.id === id) ?? null;
}

function routeFeedbackForGuess(countryId: CountryId, canComplete: boolean, puzzle: DailyPuzzle, adjacency: AdjacencyList): RouteFeedback {
  if (isCountryOnAnyShortestRoute(countryId, puzzle, adjacency)) {
    return "optimal";
  }

  if (!isCountryInPuzzleComponent(countryId, puzzle, adjacency)) {
    return "stranded";
  }

  return canComplete ? "viable" : "stranded";
}

function isCountryInPuzzleComponent(countryId: CountryId, puzzle: DailyPuzzle, adjacency: AdjacencyList): boolean {
  const fromStart = shortestEdgeDistances([puzzle.startCountryId], adjacency);
  return fromStart.has(countryId) && fromStart.has(puzzle.destinationCountryId);
}

function isCountryOnAnyShortestRoute(countryId: CountryId, puzzle: DailyPuzzle, adjacency: AdjacencyList): boolean {
  if (countryId === puzzle.startCountryId || countryId === puzzle.destinationCountryId) return false;

  const fromStart = shortestEdgeDistances([puzzle.startCountryId], adjacency);
  const fromCountry = shortestEdgeDistances([countryId], adjacency);
  const startToDestination = fromStart.get(puzzle.destinationCountryId);
  const startToCountry = fromStart.get(countryId);
  const countryToDestination = fromCountry.get(puzzle.destinationCountryId);

  return startToDestination !== undefined && startToCountry !== undefined && countryToDestination !== undefined && startToCountry + countryToDestination === startToDestination;
}

function canCompleteWithinGuessLimit(options: {
  activeNetwork: Set<CountryId>;
  guessedIds: Set<CountryId>;
  usedGuesses: number;
  puzzle: DailyPuzzle;
  adjacency: AdjacencyList;
}): boolean {
  const additionalGuesses = shortestAdditionalGuessesToDestination(options.activeNetwork, options.guessedIds, options.puzzle, options.adjacency);
  return additionalGuesses !== null && options.usedGuesses + additionalGuesses <= options.puzzle.guessLimit;
}

function shortestAdditionalGuessesToDestination(activeNetwork: Set<CountryId>, guessedIds: Set<CountryId>, puzzle: DailyPuzzle, adjacency: AdjacencyList): number | null {
  const queue = [...activeNetwork].map((countryId) => ({ countryId, cost: 0 }));
  const bestCost = new Map<CountryId, number>();
  queue.forEach(({ countryId }) => bestCost.set(countryId, 0));

  while (queue.length > 0) {
    queue.sort((left, right) => left.cost - right.cost);
    const current = queue.shift();
    if (!current) continue;

    if (current.countryId === puzzle.destinationCountryId || neighborsOf(adjacency, current.countryId).includes(puzzle.destinationCountryId)) {
      return current.cost;
    }

    for (const neighbor of neighborsOf(adjacency, current.countryId)) {
      if (neighbor === puzzle.startCountryId) continue;
      const stepCost = neighbor === puzzle.destinationCountryId || guessedIds.has(neighbor) ? 0 : 1;
      const nextCost = current.cost + stepCost;
      const knownCost = bestCost.get(neighbor);

      if (knownCost === undefined || nextCost < knownCost) {
        bestCost.set(neighbor, nextCost);
        queue.push({ countryId: neighbor, cost: nextCost });
      }
    }
  }

  return null;
}

function shortestEdgeDistances(sources: CountryId[], adjacency: AdjacencyList): Map<CountryId, number> {
  const distances = new Map<CountryId, number>();
  const queue = sources.map((source) => ({ countryId: source, distance: 0 }));
  sources.forEach((source) => distances.set(source, 0));

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;

    for (const neighbor of neighborsOf(adjacency, current.countryId)) {
      if (!distances.has(neighbor)) {
        distances.set(neighbor, current.distance + 1);
        queue.push({ countryId: neighbor, distance: current.distance + 1 });
      }
    }
  }

  return distances;
}

function cloneAttempt(attempt: DailyAttempt): DailyAttempt {
  return {
    ...attempt,
    result: attempt.result ? cloneAttemptResult(attempt.result) : null,
    hints: (attempt.hints ?? []).map((hint) => ({
      kind: hint.kind,
      countryIds: [...hint.countryIds],
      penalty: hint.penalty,
      firstLetter: hint.firstLetter
    })),
    guesses: attempt.guesses.map((guess) => ({
      ...guess,
      flagCheckpoint: guess.flagCheckpoint
        ? {
            selectedCountryId: guess.flagCheckpoint.selectedCountryId,
            answerCountryId: guess.flagCheckpoint.answerCountryId,
            correct: guess.flagCheckpoint.correct,
            scored: guess.flagCheckpoint.scored ?? true
          }
        : null,
      capitalCheckpoint: guess.capitalCheckpoint
        ? {
            selectedCapital: guess.capitalCheckpoint.selectedCapital,
            answerCapital: guess.capitalCheckpoint.answerCapital,
            correct: guess.capitalCheckpoint.correct,
            scored: guess.capitalCheckpoint.scored ?? true
          }
        : null
    }))
  };
}

function cloneAttemptResult(result: DailyAttemptResult): DailyAttemptResult {
  if (result.status === "failed") {
    return {
      status: "failed",
      puzzleScore: null,
      shortestRoute: [...result.shortestRoute],
      breakdown: {
        ...result.breakdown
      }
    };
  }

  return {
    status: "completed",
    puzzleScore: result.puzzleScore,
    shortestRoute: [...result.shortestRoute],
    breakdown: {
      ...result.breakdown,
      routeEfficiency: { ...result.breakdown.routeEfficiency },
      pathQuality: { ...result.breakdown.pathQuality },
      checkpointAccuracy: { ...result.breakdown.checkpointAccuracy },
      hintPenalty: { ...result.breakdown.hintPenalty }
    }
  };
}

function withAttempt(state: DailyPuzzleState, attempt: DailyAttempt): DailyPuzzleState {
  return {
    ...state,
    attempt
  };
}

function withComputedGuessLimit(puzzle: DailyPuzzle): DailyPuzzle {
  return {
    ...puzzle,
    guessLimit: guessLimitFor(puzzle)
  };
}

function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function deterministicRank(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function isSerializedAttempt(value: unknown): value is DailyAttempt {
  if (!value || typeof value !== "object") return false;
  const attempt = value as Partial<DailyAttempt>;
  return typeof attempt.puzzleId === "string" && typeof attempt.date === "string" && typeof attempt.status === "string" && Array.isArray(attempt.guesses);
}
