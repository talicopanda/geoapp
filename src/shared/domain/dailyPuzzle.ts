export type CountryId = string;

export type AttemptStatus = "in-progress" | "completed" | "failed";

export type RouteGuess = {
  countryId: CountryId;
  countryName: string;
  consumesGuess: true;
  active: boolean;
  routeStar: boolean;
};

export type Country = {
  id: CountryId;
  name: string;
  aliases: string[];
};

export type DailyPuzzle = {
  id: string;
  startCountryId: CountryId;
  destinationCountryId: CountryId;
  shortestRouteLength: number;
};

export type DailyAttempt = {
  puzzleId: string;
  date: string;
  status: AttemptStatus;
  guesses: RouteGuess[];
  message: string;
};

export type DailyPuzzleState = {
  puzzle: DailyPuzzle;
  countries: Country[];
  adjacency: AdjacencyList;
  attempt: DailyAttempt;
};

export type DailyPuzzlePayload = {
  puzzle: DailyPuzzle;
  countries: Country[];
  adjacency: AdjacencyList;
};

export type AdjacencyList = Record<CountryId, CountryId[]>;

export type CreateStateOptions = {
  puzzle: DailyPuzzle;
  countries: Country[];
  adjacency: AdjacencyList;
  attempt?: DailyAttempt | null;
  date?: string;
};

export function createState(options: CreateStateOptions): DailyPuzzleState {
  return {
    puzzle: options.puzzle,
    countries: options.countries,
    adjacency: options.adjacency,
    attempt:
      options.attempt ??
      createAttempt({
        puzzle: options.puzzle,
        date: options.date
      })
  };
}

export function createAttempt(options: { puzzle: DailyPuzzle; date?: string }): DailyAttempt {
  return {
    puzzleId: options.puzzle.id,
    date: options.date ?? utcDateKey(),
    status: "in-progress",
    guesses: [],
    message: "Build a land-connected network from start to destination."
  };
}

export function submitGuess(state: DailyPuzzleState, rawGuess: string): DailyPuzzleState {
  const attempt = cloneAttempt(state.attempt);

  if (attempt.status !== "in-progress") {
    return withAttempt(state, {
      ...attempt,
      message: "Today's official attempt is locked."
    });
  }

  const country = findCountry(state.countries, rawGuess);

  if (!country) {
    return withAttempt(state, {
      ...attempt,
      message: "Choose a country from the list."
    });
  }

  if (country.id === state.puzzle.startCountryId || country.id === state.puzzle.destinationCountryId) {
    return withAttempt(state, {
      ...attempt,
      message: `${country.name} is a given country.`
    });
  }

  const alreadyGuessed = attempt.guesses.some((guess) => guess.countryId === country.id);

  if (alreadyGuessed) {
    return withAttempt(state, {
      ...attempt,
      message: `${country.name} was already guessed.`
    });
  }

  attempt.guesses.push({
    countryId: country.id,
    countryName: country.name,
    consumesGuess: true,
    active: false,
    routeStar: false
  });

  recomputeActiveGuesses(attempt, state.puzzle, state.adjacency);

  const used = budgetConsumingGuesses(attempt).length;
  const limit = guessLimitFor(state.puzzle);

  if (isDestinationConnected(attempt, state.puzzle, state.adjacency)) {
    return withAttempt(state, {
      ...attempt,
      status: "completed",
      message: "Route complete. Today's official attempt is locked."
    });
  }

  if (used >= limit) {
    return withAttempt(state, {
      ...attempt,
      status: "failed",
      message: "Guess limit reached. Today's official attempt is locked."
    });
  }

  return withAttempt(state, {
    ...attempt,
    message: `${country.name} added to the map.`
  });
}

export function guessLimitFor(puzzle: DailyPuzzle): number {
  return Math.floor(puzzle.shortestRouteLength * 1.5);
}

export function utcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function visibleCountries(state: DailyPuzzleState): Country[] {
  const ids = new Set<CountryId>([state.puzzle.startCountryId, state.puzzle.destinationCountryId]);
  state.attempt.guesses.forEach((guess) => ids.add(guess.countryId));
  return [...ids].map((id) => countryById(state.countries, id)).filter((country): country is Country => Boolean(country));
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

function recomputeActiveGuesses(attempt: DailyAttempt, puzzle: DailyPuzzle, adjacency: AdjacencyList): void {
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
}

function isDestinationConnected(attempt: DailyAttempt, puzzle: DailyPuzzle, adjacency: AdjacencyList): boolean {
  return (
    neighborsOf(adjacency, puzzle.startCountryId).includes(puzzle.destinationCountryId) ||
    attempt.guesses.some((guess) => guess.active && neighborsOf(adjacency, guess.countryId).includes(puzzle.destinationCountryId))
  );
}

function neighborsOf(adjacency: AdjacencyList, countryId: CountryId): CountryId[] {
  return adjacency[countryId] ?? [];
}

function countryById(countries: Country[], id: CountryId): Country | null {
  return countries.find((country) => country.id === id) ?? null;
}

function cloneAttempt(attempt: DailyAttempt): DailyAttempt {
  return {
    ...attempt,
    guesses: attempt.guesses.map((guess) => ({ ...guess }))
  };
}

function withAttempt(state: DailyPuzzleState, attempt: DailyAttempt): DailyPuzzleState {
  return {
    ...state,
    attempt
  };
}

function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function isSerializedAttempt(value: unknown): value is DailyAttempt {
  if (!value || typeof value !== "object") return false;

  const attempt = value as Partial<DailyAttempt>;
  return (
    typeof attempt.puzzleId === "string" &&
    typeof attempt.date === "string" &&
    (attempt.status === "in-progress" || attempt.status === "completed" || attempt.status === "failed") &&
    typeof attempt.message === "string" &&
    Array.isArray(attempt.guesses)
  );
}
