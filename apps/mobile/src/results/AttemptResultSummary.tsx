import { StyleSheet, Text, View } from "react-native";
import type { CountryId } from "@geoapp/contracts";
import type { DailyPuzzleState } from "@geoapp/game-engine";

type AttemptResultSummaryProps = {
  state: DailyPuzzleState;
};

export function AttemptResultSummary(props: AttemptResultSummaryProps) {
  const result = props.state.attempt.result;
  if (!result) return null;

  const routeFlags = result.shortestRoute.map((countryId) => flagEmojiForCountryId(props.state, countryId)).join(" \u2192 ");

  if (result.status === "failed") {
    return (
      <View style={styles.summary}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Shortest route</Text>
          </View>
          <Text style={styles.noScore}>No score</Text>
        </View>
        <Text style={styles.route}>{routeFlags}</Text>
        <Text style={styles.meta}>
          Stars before failure: {result.breakdown.checkpointStarsEarned}/{result.breakdown.checkpointStarsAvailable} ★
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.summary}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.eyebrow}>Result</Text>
          <Text style={styles.title}>Puzzle Score</Text>
        </View>
        <Text style={styles.score}>{result.puzzleScore}</Text>
      </View>

      <View style={styles.breakdownGrid}>
        <ScorePill label="Route" value={`${result.breakdown.routeEfficiency.points}/${result.breakdown.routeEfficiency.maxPoints}`} />
        <ScorePill label="Path" value={`${result.breakdown.pathQuality.points}/${result.breakdown.pathQuality.maxPoints}`} />
        <ScorePill label="Checkpoints" value={`${result.breakdown.checkpointAccuracy.points}/${result.breakdown.checkpointAccuracy.maxPoints}`} />
        <ScorePill label="Hints" value={`-${result.breakdown.hintPenalty.points}`} />
      </View>

      <Text style={styles.meta}>
        Shortest route delta: {formatDelta(result.breakdown.shortestRouteDelta)} | Checkpoints: {result.breakdown.checkpointStarsEarned}/{result.breakdown.checkpointStarsAvailable}
      </Text>
      <Text style={styles.route}>{routeFlags}</Text>
    </View>
  );
}

function ScorePill(props: { label: string; value: string }) {
  return (
    <View style={styles.scorePill}>
      <Text style={styles.scorePillLabel}>{props.label}</Text>
      <Text style={styles.scorePillValue}>{props.value}</Text>
    </View>
  );
}

function flagEmojiForCountryId(state: DailyPuzzleState, countryId: CountryId): string {
  const country = state.countries.find((item) => item.id === countryId);
  if (!country) return String.fromCodePoint(0x2691);
  const alpha2 = country.aliases.find((alias) => /^[A-Z]{2}$/.test(alias));
  if (!alpha2) return String.fromCodePoint(0x2691);
  return [...alpha2].map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0))).join("");
}

function formatDelta(delta: number): string {
  return delta === 0 ? "perfect path" : `+${delta}`;
}

const styles = StyleSheet.create({
  summary: {
    marginTop: 12,
    marginBottom: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#353254",
    backgroundColor: "#101023",
    padding: 16
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  eyebrow: {
    color: "#c4b5fd",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  title: {
    marginTop: 2,
    color: "#f4fffb",
    fontSize: 18,
    fontWeight: "900"
  },
  score: {
    minWidth: 58,
    color: "#c084fc",
    fontSize: 34,
    fontWeight: "900",
    textAlign: "right"
  },
  noScore: {
    color: "#fda4af",
    fontSize: 14,
    fontWeight: "900"
  },
  breakdownGrid: {
    marginTop: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  scorePill: {
    minWidth: "47%",
    flexGrow: 1,
    borderRadius: 8,
    backgroundColor: "#211638",
    paddingHorizontal: 10,
    paddingVertical: 9
  },
  scorePillLabel: {
    color: "#a8acc8",
    fontSize: 12,
    fontWeight: "800"
  },
  scorePillValue: {
    marginTop: 3,
    color: "#f4fffb",
    fontSize: 15,
    fontWeight: "900"
  },
  meta: {
    marginTop: 12,
    color: "#a8acc8",
    fontSize: 12,
    fontWeight: "800"
  },
  route: {
    marginTop: 10,
    color: "#ddd6fe",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 19
  }
});
