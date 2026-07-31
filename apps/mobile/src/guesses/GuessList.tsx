import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { CountryId } from "@geoapp/contracts";
import { capitalCheckpointOptions, flagCheckpointOptions, routeGuessStars, type DailyPuzzleState } from "@geoapp/game-engine";
import { flagEmojiForCountry, flagEmojiForCountryId } from "../countries/flagEmoji";
import type { ActiveCheckpoint, CheckpointFeedback } from "./useCheckpointFlow";

type GuessListProps = {
  state: DailyPuzzleState;
  activeCheckpoint: ActiveCheckpoint;
  checkpointFeedback: CheckpointFeedback;
  capitalQuery: string;
  onCapitalQueryChange: (query: string) => void;
  onInspectCountry: (countryId: CountryId) => void;
  onOpenCheckpoint: (countryId: CountryId, kind: "flag" | "capital") => void;
  onFlagAttempt: (countryId: CountryId, selectedCountryId: CountryId) => void;
  onCapitalAttempt: (countryId: CountryId, selectedCapital: string) => void;
  onCloseCheckpoint: () => void;
};

export function GuessList(props: GuessListProps) {
  return (
    <View style={styles.guessListPanel}>
      <Text style={styles.sectionTitle}>Guess List</Text>
      {props.state.attempt.guesses.length === 0 ? <Text style={styles.empty}>No guesses yet.</Text> : null}
      {props.state.attempt.guesses.map((item, index) => {
        const stars = routeGuessStars(item);
        const checkpointOpen = props.activeCheckpoint?.countryId === item.countryId;
        return (
          <View key={item.countryId}>
            <Pressable
              onPress={() => {
                props.onInspectCountry(item.countryId);
              }}
              style={({ pressed }) => [styles.guessRow, item.active ? styles.activeGuessRow : styles.compactGuessRow, index === 0 ? styles.firstGuessRow : null, pressed ? styles.guessRowPressed : null]}
            >
              <Text style={styles.guessNumber}>{index + 1}.</Text>
              <View style={styles.guessSummary}>
                <Text numberOfLines={1} ellipsizeMode="tail" style={styles.guessName}>{item.countryName}</Text>
                {!item.active ? <Text style={styles.inactiveLabel}>Inactive</Text> : null}
              </View>
              {item.active ? (
                <View style={styles.checkpointControls}>
                  <Pressable disabled={Boolean(item.flagCheckpoint)} onPress={() => props.onOpenCheckpoint(item.countryId, "flag")} style={[styles.checkpointButton, item.flagCheckpoint ? styles.checkpointButtonDone : null]}>
                    <Text style={styles.checkpointButtonText}>{item.flagCheckpoint ? flagEmojiForCountryId(props.state, item.flagCheckpoint.answerCountryId) : "Flag"}</Text>
                  </Pressable>
                  <Pressable disabled={Boolean(item.capitalCheckpoint)} onPress={() => props.onOpenCheckpoint(item.countryId, "capital")} style={[styles.checkpointButton, item.capitalCheckpoint ? styles.checkpointButtonDone : null]}>
                    <Text style={styles.checkpointButtonText}>{item.capitalCheckpoint?.answerCapital ?? "Capital"}</Text>
                  </Pressable>
                </View>
              ) : null}
              <Text style={styles.starRating}>{"★".repeat(stars)}{"☆".repeat(3 - stars)}</Text>
            </Pressable>
            {checkpointOpen ? (
              <CheckpointPanel
                state={props.state}
                countryId={item.countryId}
                kind={props.activeCheckpoint?.kind ?? "flag"}
                capitalQuery={props.capitalQuery}
                feedback={props.checkpointFeedback}
                onCapitalQueryChange={props.onCapitalQueryChange}
                onFlagAttempt={props.onFlagAttempt}
                onCapitalAttempt={props.onCapitalAttempt}
                onClose={props.onCloseCheckpoint}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function CheckpointPanel(props: {
  state: DailyPuzzleState;
  countryId: CountryId;
  kind: "flag" | "capital";
  capitalQuery: string;
  feedback: CheckpointFeedback;
  onCapitalQueryChange: (query: string) => void;
  onFlagAttempt: (countryId: CountryId, selectedCountryId: CountryId) => void;
  onCapitalAttempt: (countryId: CountryId, selectedCapital: string) => void;
  onClose: () => void;
}) {
  const guess = props.state.attempt.guesses.find((item) => item.countryId === props.countryId);
  const country = props.state.countries.find((item) => item.id === props.countryId);
  if (!guess || !country) return null;

  const attempted = props.kind === "flag" ? guess.flagCheckpoint : guess.capitalCheckpoint;
  const feedback = props.feedback?.countryId === props.countryId && props.feedback.kind === props.kind ? props.feedback : null;
  const feedbackCorrect = feedback?.correct ?? attempted?.correct ?? false;

  return (
    <View style={styles.checkpointPanel}>
      <View style={styles.checkpointHeader}>
        <Text style={styles.checkpointTitle}>{props.kind === "flag" ? "Flag Checkpoint" : "Capital Checkpoint"}</Text>
        <Pressable onPress={props.onClose} style={styles.closeCheckpointButton}>
          <Text style={styles.closeCheckpointText}>Close</Text>
        </Pressable>
      </View>
      <Text style={styles.checkpointPrompt}>{country.name}</Text>
      {attempted ? (
        <View style={[styles.checkpointFeedback, feedbackCorrect ? styles.checkpointFeedbackCorrect : styles.checkpointFeedbackWrong]}>
          <Text style={styles.checkpointFeedbackText}>{feedbackCorrect ? "Correct" : "Not quite"}</Text>
        </View>
      ) : props.kind === "flag" ? (
        <View style={styles.flagOptions}>
          {flagCheckpointOptions(props.state, props.countryId).map((option) => (
            <Pressable
              key={option.id}
              onPress={() => {
                Keyboard.dismiss();
                props.onFlagAttempt(props.countryId, option.id);
              }}
              style={styles.flagOption}
            >
              <View style={styles.flagTokenFrame}>
                <Text style={styles.flagToken}>{flagEmojiForCountry(option)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : (
        <View>
          <TextInput value={props.capitalQuery} onChangeText={props.onCapitalQueryChange} placeholder="Type a capital" placeholderTextColor="#8f95b2" editable={!attempted} autoCorrect={false} autoCapitalize="words" returnKeyType="done" style={styles.input} />
          {!attempted && props.capitalQuery.trim().length > 0 ? (
            <View style={styles.capitalOptions}>
              <ScrollView keyboardShouldPersistTaps="handled">
                {capitalCheckpointOptions(props.state, props.capitalQuery).map((capital) => (
                  <Pressable key={capital} onPress={() => props.onCapitalAttempt(props.countryId, capital)} style={styles.capitalOption}>
                    <Text style={styles.capitalOptionText}>{capital}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  guessListPanel: {},
  sectionTitle: {
    color: "#f4fffb",
    fontSize: 18,
    fontWeight: "800"
  },
  empty: {
    marginTop: 8,
    color: "#a8acc8"
  },
  guessRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#353254",
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  activeGuessRow: {
    minHeight: 44,
    paddingVertical: 8
  },
  compactGuessRow: {
    minHeight: 36,
    paddingVertical: 7
  },
  firstGuessRow: {
    marginTop: 10
  },
  guessRowPressed: {
    backgroundColor: "#1d1932"
  },
  guessNumber: {
    minWidth: 28,
    color: "#a8acc8",
    fontWeight: "800"
  },
  guessName: {
    color: "#f4fffb",
    fontWeight: "800"
  },
  guessSummary: {
    flex: 1,
    minWidth: 0
  },
  inactiveLabel: {
    marginTop: 2,
    color: "#8f95b2",
    fontSize: 12,
    fontWeight: "700"
  },
  starRating: {
    minWidth: 44,
    color: "#c084fc",
    fontSize: 13,
    fontWeight: "900",
    flexShrink: 0,
    textAlign: "right"
  },
  checkpointControls: {
    flexDirection: "row",
    gap: 6,
    flexShrink: 0
  },
  checkpointButton: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#27213f",
    paddingHorizontal: 9
  },
  checkpointButtonDone: {
    opacity: 0.74
  },
  checkpointButtonText: {
    color: "#ddd6fe",
    fontSize: 13,
    fontWeight: "800"
  },
  checkpointPanel: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#353254",
    backgroundColor: "#101023",
    paddingHorizontal: 12,
    paddingVertical: 12
  },
  checkpointHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  checkpointTitle: {
    color: "#f4fffb",
    fontWeight: "900"
  },
  closeCheckpointButton: {
    minHeight: 30,
    justifyContent: "center",
    borderRadius: 8,
    paddingHorizontal: 8
  },
  closeCheckpointText: {
    color: "#a8acc8",
    fontSize: 12,
    fontWeight: "800"
  },
  checkpointPrompt: {
    marginTop: 6,
    marginBottom: 10,
    color: "#c4b5fd",
    fontWeight: "800"
  },
  checkpointFeedback: {
    minHeight: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    padding: 12
  },
  checkpointFeedbackCorrect: {
    borderColor: "#8b5cf6",
    backgroundColor: "#211638"
  },
  checkpointFeedbackWrong: {
    borderColor: "#fb7185",
    backgroundColor: "#2a1628"
  },
  checkpointFeedbackText: {
    color: "#f4fffb",
    fontSize: 16,
    fontWeight: "900"
  },
  flagOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  flagOption: {
    width: "22.5%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#353254",
    backgroundColor: "#151528"
  },
  flagTokenFrame: {
    height: 38,
    width: "100%",
    alignItems: "center",
    justifyContent: "center"
  },
  flagToken: {
    color: "#f4fffb",
    fontSize: 31,
    lineHeight: 31,
    textAlign: "center",
    includeFontPadding: false,
    transform: [{ translateY: -1 }]
  },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#3f3b63",
    paddingHorizontal: 12,
    color: "#f4fffb",
    backgroundColor: "#0d0d20"
  },
  capitalOptions: {
    marginTop: 8,
    maxHeight: 132,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#353254",
    overflow: "hidden"
  },
  capitalOption: {
    minHeight: 38,
    justifyContent: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#353254",
    paddingHorizontal: 10
  },
  capitalOptionText: {
    color: "#f4fffb",
    fontWeight: "800"
  }
});
