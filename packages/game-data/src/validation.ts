import type { AdjacencyList, BorderPolicy, Country, CountryId, DailyScheduleEntry, DataVersion } from "@geoapp/contracts";

export type GameDataValidationInput = {
  dataVersion: DataVersion;
  countries: Country[];
  adjacency: AdjacencyList;
  borderPolicy?: BorderPolicy;
  dailySchedule: DailyScheduleEntry[];
  todayUtcDate?: string;
  requiredFuturePuzzles?: number;
  routeLengthRange?: {
    min: number;
    max: number;
  };
};

export type GameDataValidationResult = {
  valid: boolean;
  errors: string[];
  connectedComponents: CountryId[][];
};

const defaultRouteLengthRange = {
  min: 4,
  max: 9
};

export function validateGameData(input: GameDataValidationInput): GameDataValidationResult {
  const requiredFuturePuzzles = input.requiredFuturePuzzles ?? 30;
  const routeLengthRange = input.routeLengthRange ?? defaultRouteLengthRange;
  const errors: string[] = [];
  const countriesById = new Map(input.countries.map((country) => [country.id, country]));

  validateDataVersion(input.dataVersion, errors);
  validateCountries(input.countries, errors);
  validateBorderPolicy(input.borderPolicy, errors);
  validateAdjacency(input.adjacency, countriesById, errors);

  const connectedComponents = deriveConnectedComponents(input.countries, input.adjacency);
  validateDailySchedule({
    schedule: input.dailySchedule,
    countriesById,
    countries: input.countries,
    adjacency: input.adjacency,
    connectedComponents,
    todayUtcDate: input.todayUtcDate ?? utcDateKey(),
    requiredFuturePuzzles,
    routeLengthRange,
    errors
  });

  return {
    valid: errors.length === 0,
    errors,
    connectedComponents
  };
}

export function assertValidGameData(input: GameDataValidationInput): void {
  const result = validateGameData(input);

  if (!result.valid) {
    throw new Error(`Game data validation failed:\n${result.errors.map((error) => `- ${error}`).join("\n")}`);
  }
}

export function deriveConnectedComponents(countries: Country[], adjacency: AdjacencyList): CountryId[][] {
  const routeEligibleIds = new Set(countries.filter((country) => country.routeEligible).map((country) => country.id));
  const unseen = new Set(routeEligibleIds);
  const components: CountryId[][] = [];

  for (const countryId of routeEligibleIds) {
    if (!unseen.has(countryId)) continue;

    const component: CountryId[] = [];
    const queue = [countryId];
    unseen.delete(countryId);

    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) continue;
      component.push(current);

      for (const neighbor of neighborsOf(adjacency, current)) {
        if (routeEligibleIds.has(neighbor) && unseen.has(neighbor)) {
          unseen.delete(neighbor);
          queue.push(neighbor);
        }
      }
    }

    components.push(component.sort());
  }

  return components.sort((left, right) => left[0].localeCompare(right[0]));
}

export function shortestIntermediateRouteLength(
  startCountryId: CountryId,
  destinationCountryId: CountryId,
  adjacency: AdjacencyList,
  countries?: Country[]
): number | null {
  const routeEligibleIds = countries ? new Set(countries.filter((country) => country.routeEligible).map((country) => country.id)) : null;
  const distances = new Map<CountryId, number>([[startCountryId, 0]]);
  const queue = [startCountryId];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;

    if (current === destinationCountryId) {
      const edgeCount = distances.get(current);
      return edgeCount === undefined ? null : Math.max(edgeCount - 1, 0);
    }

    for (const neighbor of neighborsOf(adjacency, current)) {
      if (routeEligibleIds && !routeEligibleIds.has(neighbor)) continue;

      if (!distances.has(neighbor)) {
        distances.set(neighbor, (distances.get(current) ?? 0) + 1);
        queue.push(neighbor);
      }
    }
  }

  return null;
}

function validateDataVersion(dataVersion: DataVersion, errors: string[]): void {
  for (const key of ["countries", "adjacency", "assets", "scoring"] as const) {
    if (!dataVersion[key]) {
      errors.push(`Data version is missing ${key}.`);
    }
  }
}

function validateCountries(countries: Country[], errors: string[]): void {
  const seen = new Set<CountryId>();

  countries.forEach((country) => {
    if (seen.has(country.id)) {
      errors.push(`Country ${country.id} is duplicated.`);
    }

    seen.add(country.id);

    if (!country.name) errors.push(`Country ${country.id} is missing a name.`);
    if (!country.capital) errors.push(`Country ${country.id} is missing a capital.`);
    if (!country.flagAssetKey) errors.push(`Country ${country.id} is missing a flag asset key.`);
    if (!country.geometryAssetKey) errors.push(`Country ${country.id} is missing a geometry asset key.`);
  });

  if (!countries.some((country) => country.routeEligible)) {
    errors.push("At least one route-eligible country is required.");
  }

  if (!countries.some((country) => country.endpointEligible)) {
    errors.push("At least one endpoint-eligible country is required.");
  }
}

function validateBorderPolicy(borderPolicy: BorderPolicy | undefined, errors: string[]): void {
  if (!borderPolicy) {
    errors.push("Border Policy is required for auditable land-border rules.");
    return;
  }

  if (!borderPolicy.landBordersOnly) {
    errors.push("Border Policy must be land-borders-only.");
  }

  for (const excludedType of ["sea crossing", "ferry", "bridge", "tunnel", "territory link"]) {
    if (!borderPolicy.excludedLinkTypes.includes(excludedType)) {
      errors.push(`Border Policy must explicitly exclude ${excludedType}.`);
    }
  }
}

function validateAdjacency(adjacency: AdjacencyList, countriesById: Map<CountryId, Country>, errors: string[]): void {
  for (const [countryId, neighbors] of Object.entries(adjacency)) {
    if (!countriesById.has(countryId)) {
      errors.push(`Adjacency references unknown country ${countryId}.`);
      continue;
    }

    if (new Set(neighbors).size !== neighbors.length) {
      errors.push(`Adjacency for ${countryId} contains duplicate neighbors.`);
    }

    for (const neighbor of neighbors) {
      if (!countriesById.has(neighbor)) {
        errors.push(`Adjacency for ${countryId} references unknown neighbor ${neighbor}.`);
        continue;
      }

      if (neighbor === countryId) {
        errors.push(`Adjacency for ${countryId} contains a self-link.`);
      }

      if (!neighborsOf(adjacency, neighbor).includes(countryId)) {
        errors.push(`Adjacency is not symmetric between ${countryId} and ${neighbor}.`);
      }
    }
  }
}

function validateDailySchedule(options: {
  schedule: DailyScheduleEntry[];
  countriesById: Map<CountryId, Country>;
  countries: Country[];
  adjacency: AdjacencyList;
  connectedComponents: CountryId[][];
  todayUtcDate: string;
  requiredFuturePuzzles: number;
  routeLengthRange: {
    min: number;
    max: number;
  };
  errors: string[];
}): void {
  const futureSchedule = options.schedule.filter((entry) => entry.utcDate >= options.todayUtcDate).sort((left, right) => left.utcDate.localeCompare(right.utcDate));
  const seenDates = new Set<string>();

  if (futureSchedule.length < options.requiredFuturePuzzles) {
    options.errors.push(`Daily Schedule must include at least ${options.requiredFuturePuzzles} UTC puzzles from ${options.todayUtcDate}; found ${futureSchedule.length}.`);
  }

  futureSchedule.forEach((entry, index) => {
    if (!isUtcDate(entry.utcDate)) {
      options.errors.push(`Daily Schedule entry ${entry.id} has invalid UTC date ${entry.utcDate}.`);
    }

    if (seenDates.has(entry.utcDate)) {
      options.errors.push(`Daily Schedule has more than one puzzle for ${entry.utcDate}.`);
    }

    seenDates.add(entry.utcDate);

    const expectedDate = addUtcDays(options.todayUtcDate, index);
    if (index < options.requiredFuturePuzzles && entry.utcDate !== expectedDate) {
      options.errors.push(`Daily Schedule is missing contiguous UTC puzzle ${expectedDate}.`);
    }

    validateScheduledPair(entry, options);
  });
}

function validateScheduledPair(
  entry: DailyScheduleEntry,
  options: {
    countriesById: Map<CountryId, Country>;
    countries: Country[];
    adjacency: AdjacencyList;
    connectedComponents: CountryId[][];
    routeLengthRange: {
      min: number;
      max: number;
    };
    errors: string[];
  }
): void {
  const start = options.countriesById.get(entry.startCountryId);
  const destination = options.countriesById.get(entry.destinationCountryId);

  if (!start) options.errors.push(`Daily Schedule entry ${entry.id} references unknown start country ${entry.startCountryId}.`);
  if (!destination) options.errors.push(`Daily Schedule entry ${entry.id} references unknown destination country ${entry.destinationCountryId}.`);
  if (!start || !destination) return;

  if (!start.endpointEligible) options.errors.push(`Daily Schedule entry ${entry.id} uses non-endpoint start country ${start.id}.`);
  if (!destination.endpointEligible) options.errors.push(`Daily Schedule entry ${entry.id} uses non-endpoint destination country ${destination.id}.`);

  if (!sameComponent(start.id, destination.id, options.connectedComponents)) {
    options.errors.push(`Daily Schedule entry ${entry.id} uses countries from different connected components.`);
    return;
  }

  const routeLength = shortestIntermediateRouteLength(start.id, destination.id, options.adjacency, options.countries);
  if (routeLength === null) {
    options.errors.push(`Daily Schedule entry ${entry.id} has no land route.`);
    return;
  }

  if (routeLength < options.routeLengthRange.min || routeLength > options.routeLengthRange.max) {
    options.errors.push(
      `Daily Schedule entry ${entry.id} has shortest route length ${routeLength}; expected ${options.routeLengthRange.min}-${options.routeLengthRange.max}.`
    );
  }
}

function sameComponent(left: CountryId, right: CountryId, connectedComponents: CountryId[][]): boolean {
  return connectedComponents.some((component) => component.includes(left) && component.includes(right));
}

function neighborsOf(adjacency: AdjacencyList, countryId: CountryId): CountryId[] {
  return adjacency[countryId] ?? [];
}

function utcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function addUtcDays(utcDate: string, days: number): string {
  const date = new Date(`${utcDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return utcDateKey(date);
}

function isUtcDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}
