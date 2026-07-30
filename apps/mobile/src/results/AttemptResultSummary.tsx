import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { CountryId } from "@geoapp/contracts";
import type { DailyPuzzleState } from "@geoapp/game-engine";

type AttemptResultSummaryProps = {
  state: DailyPuzzleState;
};

export function AttemptResultSummary(props: AttemptResultSummaryProps) {
  const result = props.state.attempt.result;
  const [selectedRouteCountryId, setSelectedRouteCountryId] = useState<CountryId | null>(null);
  if (!result) return null;

  if (result.status === "failed") {
    return (
      <View style={styles.summary}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Shortest route</Text>
          </View>
          <Text style={styles.noScore}>No score</Text>
        </View>
        <ShortestRouteFlags
          state={props.state}
          route={result.shortestRoute}
          selectedCountryId={selectedRouteCountryId}
          onSelectCountry={setSelectedRouteCountryId}
        />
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
      <ShortestRouteFlags
        state={props.state}
        route={result.shortestRoute}
        selectedCountryId={selectedRouteCountryId}
        onSelectCountry={setSelectedRouteCountryId}
      />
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

function ShortestRouteFlags(props: {
  state: DailyPuzzleState;
  route: CountryId[];
  selectedCountryId: CountryId | null;
  onSelectCountry: (countryId: CountryId | null) => void;
}) {
  const selectedCountry = props.selectedCountryId ? props.state.countries.find((country) => country.id === props.selectedCountryId) : null;

  return (
    <View style={styles.routeBlock}>
      <View style={styles.route}>
        {props.route.map((countryId, index) => (
          <View key={countryId} style={styles.routeItem}>
            {index > 0 ? <Text style={styles.routeArrow}>→</Text> : null}
            <Pressable
              accessibilityLabel={`Show ${countryName(props.state, countryId)} on shortest route`}
              onPress={() => props.onSelectCountry(props.selectedCountryId === countryId ? null : countryId)}
              style={({ pressed }) => [styles.routeFlagButton, props.selectedCountryId === countryId ? styles.routeFlagButtonSelected : null, pressed ? styles.routeFlagButtonPressed : null]}
            >
              <Text style={styles.routeFlag}>{flagEmojiForCountryId(props.state, countryId)}</Text>
            </Pressable>
          </View>
        ))}
      </View>
      {selectedCountry ? (
        <View style={styles.routeTooltip}>
          <Text style={styles.routeTooltipText}>{selectedCountry.name}</Text>
        </View>
      ) : null}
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

function countryName(state: DailyPuzzleState, countryId: CountryId): string {
  return state.countries.find((country) => country.id === countryId)?.name ?? countryId;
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
  routeBlock: {
    marginTop: 10,
    alignItems: "flex-start"
  },
  route: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4
  },
  routeItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  routeArrow: {
    color: "#8f95b2",
    fontSize: 13,
    fontWeight: "900"
  },
  routeFlagButton: {
    minHeight: 30,
    minWidth: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#19162d",
    borderWidth: 1,
    borderColor: "transparent"
  },
  routeFlagButtonSelected: {
    borderColor: "#a855f7",
    backgroundColor: "#27213f"
  },
  routeFlagButtonPressed: {
    backgroundColor: "#211638"
  },
  routeFlag: {
    color: "#ddd6fe",
    fontSize: 18,
    lineHeight: 22
  },
  routeTooltip: {
    marginTop: 10,
    borderRadius: 8,
    backgroundColor: "#27213f",
    paddingHorizontal: 10,
    paddingVertical: 7
  },
  routeTooltipText: {
    color: "#f4fffb",
    fontSize: 13,
    fontWeight: "900"
  }
});
