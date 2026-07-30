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
