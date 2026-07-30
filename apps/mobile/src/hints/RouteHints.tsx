import { Pressable, StyleSheet, Text, View } from "react-native";
import type { RouteHintKind } from "@geoapp/contracts";
import type { DailyPuzzleState } from "@geoapp/game-engine";

type RouteHintsProps = {
  state: DailyPuzzleState;
  onUseHint: (kind: RouteHintKind) => void;
};

const hintOptions: Array<{
  kind: RouteHintKind;
  label: string;
  detail: string;
}> = [
  {
    kind: "outline",
    label: "Outlines",
    detail: "Nearby"
  },
  {
    kind: "letter-shape",
    label: "Initial",
    detail: "Shape"
  },
  {
    kind: "shortest-path",
    label: "Next",
    detail: "Path"
  }
];

export function RouteHints(props: RouteHintsProps) {
  const locked = props.state.attempt.status !== "in-progress";

  return (
    <View style={styles.hints}>
      {hintOptions.map((hint) => {
        const usedHint = props.state.attempt.hints.find((item) => item.kind === hint.kind);
        return (
          <Pressable key={hint.kind} disabled={locked || Boolean(usedHint)} onPress={() => props.onUseHint(hint.kind)} style={({ pressed }) => [styles.hintButton, usedHint ? styles.hintButtonUsed : null, locked || usedHint ? styles.hintButtonDisabled : null, pressed ? styles.hintButtonPressed : null]}>
            <Text style={styles.hintLabel}>{hint.label}</Text>
            <Text style={styles.hintDetail}>{usedHint ? usedHintSummary(props.state, usedHint.kind) : `${hint.detail} -${usedHintPenaltyPreview(props.state, hint.kind)}`}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function usedHintSummary(state: DailyPuzzleState, kind: RouteHintKind): string {
  const hint = state.attempt.hints.find((item) => item.kind === kind);
  if (!hint) return "";
  if (hint.kind === "letter-shape") return hint.firstLetter ? `${hint.firstLetter} shown` : "Used";
  return `${hint.countryIds.length} shown`;
}

function usedHintPenaltyPreview(state: DailyPuzzleState, kind: RouteHintKind): number {
  if (kind === "outline") return state.hints.outlinePenalty;
  if (kind === "letter-shape") return state.hints.letterShapePenalty;
  return state.hints.shortestPathPenalty;
}

const styles = StyleSheet.create({
  hints: {
    marginTop: 12,
    flexDirection: "row",
    gap: 8
  },
  hintButton: {
    minHeight: 54,
    flex: 1,
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#3f3b63",
    backgroundColor: "#19162d",
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  hintButtonPressed: {
    backgroundColor: "#211638"
  },
  hintButtonUsed: {
    borderColor: "#a855f7",
    backgroundColor: "#27213f"
  },
  hintButtonDisabled: {
    opacity: 0.68
  },
  hintLabel: {
    color: "#f4fffb",
    fontSize: 13,
    fontWeight: "900"
  },
  hintDetail: {
    marginTop: 3,
    color: "#a8acc8",
    fontSize: 11,
    fontWeight: "800"
  }
});
