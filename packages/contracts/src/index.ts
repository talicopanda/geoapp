export type CountryId = string;

export type DataVersion = {
  countries: string;
  adjacency: string;
  assets: string;
  scoring: string;
};

export type Country = {
  id: CountryId;
  name: string;
  aliases: string[];
  capital: string;
  routeEligible: boolean;
  endpointEligible: boolean;
  flagAssetKey: string;
  geometryAssetKey: string;
};

export type CountryGeometry = {
  countryId: CountryId;
  assetKey: string;
  pathData: string;
  labelPoint: {
    x: number;
    y: number;
  };
  tiny: boolean;
};

export type AdjacencyList = Record<CountryId, CountryId[]>;

export type BorderPolicy = {
  landBordersOnly: true;
  excludedLinkTypes: string[];
  documentedExceptions: Array<{
    countryIds: [CountryId, CountryId];
    reason: string;
  }>;
};

export type DailyPuzzle = {
  id: string;
  utcDate: string;
  startCountryId: CountryId;
  destinationCountryId: CountryId;
  shortestRouteLength: number;
  guessLimit: number;
};

export type DailyScheduleEntry = {
  id: string;
  utcDate: string;
  startCountryId: CountryId;
  destinationCountryId: CountryId;
};

export type ScoringConfig = {
  perfectScore: 100;
  routeEfficiencyWeight: number;
  pathQualityWeight: number;
  checkpointAccuracyWeight: number;
  hintPenaltyWeight: number;
};

export type HintConfig = {
  outlinePenalty: number;
  letterShapePenalty: number;
  shortestPathPenalty: number;
};

export type RouteHintKind = "outline" | "letter-shape" | "shortest-path";

export type RouteHintUse = {
  kind: RouteHintKind;
  countryIds: CountryId[];
  penalty: number;
  firstLetter: string | null;
};

export type DailyPlayPacket = {
  puzzle: DailyPuzzle;
  requiredDataVersion: DataVersion;
  scoring: ScoringConfig;
  hints: HintConfig;
  publishedAt: string;
};

export type PushNotificationPlatform = "ios" | "android";

export type PushTokenType = "expo";

export type DailyReminderSettings = {
  enabled: boolean;
  utcHour: number;
  utcMinute: number;
};

export type DevicePushRegistrationRequest = {
  token: string;
  tokenType: PushTokenType;
  platform: PushNotificationPlatform;
  appVersion: string;
  gameDataVersion: DataVersion;
  reminders: DailyReminderSettings;
};

export type DevicePushRegistrationResponse = {
  deviceId: string;
  status: "registered" | "updated";
  registeredAt: string;
};

export const devicePushRegistrationEndpoint = "/api/push/device-registrations";

export function parseDevicePushRegistrationRequest(value: unknown): DevicePushRegistrationRequest {
  const record = requireRecord(value, "registration");
  const token = requireString(record.token, "token");
  const tokenType = requireEnum(record.tokenType, ["expo"], "tokenType");
  const platform = requireEnum(record.platform, ["ios", "android"], "platform");
  const appVersion = requireString(record.appVersion, "appVersion");
  const gameDataVersion = parseDataVersion(record.gameDataVersion);
  const reminders = parseDailyReminderSettings(record.reminders);

  if (token.trim().length === 0) throw new Error("token is required.");
  if (appVersion.trim().length === 0) throw new Error("appVersion is required.");

  return {
    token,
    tokenType,
    platform,
    appVersion,
    gameDataVersion,
    reminders
  };
}

function parseDataVersion(value: unknown): DataVersion {
  const record = requireRecord(value, "gameDataVersion");
  return {
    countries: requireString(record.countries, "gameDataVersion.countries"),
    adjacency: requireString(record.adjacency, "gameDataVersion.adjacency"),
    assets: requireString(record.assets, "gameDataVersion.assets"),
    scoring: requireString(record.scoring, "gameDataVersion.scoring")
  };
}

function parseDailyReminderSettings(value: unknown): DailyReminderSettings {
  const record = requireRecord(value, "reminders");
  const enabled = requireBoolean(record.enabled, "reminders.enabled");
  const utcHour = requireIntegerInRange(record.utcHour, 0, 23, "reminders.utcHour");
  const utcMinute = requireIntegerInRange(record.utcMinute, 0, 59, "reminders.utcMinute");
  return {
    enabled,
    utcHour,
    utcMinute
  };
}

function requireRecord(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${field} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new Error(`${field} must be a string.`);
  }
  return value;
}

function requireBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${field} must be a boolean.`);
  }
  return value;
}

function requireEnum<const T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new Error(`${field} is invalid.`);
  }
  return value as T;
}

function requireIntegerInRange(value: unknown, min: number, max: number, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${field} must be an integer from ${min} to ${max}.`);
  }
  return value;
}

export type AttemptStatus = "in-progress" | "completed" | "failed";

export type RouteFeedback = "optimal" | "viable" | "stranded";

export type RouteGuess = {
  countryId: CountryId;
  countryName: string;
  consumesGuess: true;
  active: boolean;
  routeStar: boolean;
  routeFeedback: RouteFeedback;
  deadEnd: boolean;
  flagCheckpoint: FlagCheckpointAttempt | null;
  capitalCheckpoint: CapitalCheckpointAttempt | null;
};

export type FlagCheckpointAttempt = {
  selectedCountryId: CountryId;
  answerCountryId: CountryId;
  correct: boolean;
  scored: boolean;
};

export type CapitalCheckpointAttempt = {
  selectedCapital: string;
  answerCapital: string;
  correct: boolean;
  scored: boolean;
};

export type ScoreComponent = {
  label: string;
  points: number;
  maxPoints: number;
  percent: number;
};

export type ScoreBreakdown = {
  routeEfficiency: ScoreComponent;
  pathQuality: ScoreComponent;
  checkpointAccuracy: ScoreComponent;
  hintPenalty: {
    label: string;
    points: number;
  };
  shortestRouteDelta: number;
  shortestCompletedRouteLength: number | null;
  shortestRouteLength: number;
  totalGuesses: number;
  checkpointStarsEarned: number;
  checkpointStarsAvailable: number;
};

export type CompletedAttemptResult = {
  status: "completed";
  puzzleScore: number;
  breakdown: ScoreBreakdown;
  shortestRoute: CountryId[];
};

export type FailedAttemptResult = {
  status: "failed";
  puzzleScore: null;
  breakdown: Pick<ScoreBreakdown, "checkpointStarsEarned" | "checkpointStarsAvailable" | "shortestRouteLength" | "totalGuesses">;
  shortestRoute: CountryId[];
};

export type DailyAttemptResult = CompletedAttemptResult | FailedAttemptResult;

export type DailyAttempt = {
  puzzleId: string;
  date: string;
  status: AttemptStatus;
  guesses: RouteGuess[];
  hints: RouteHintUse[];
  message: string;
  result: DailyAttemptResult | null;
};
