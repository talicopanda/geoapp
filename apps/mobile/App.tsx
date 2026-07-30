import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { fixtureAdjacency, fixtureCountries, gameDataVersion } from "@geoapp/game-data";
import { capitalCheckpointOptions, createState, deserializeAttempt, flagCheckpointOptions, routeGuessStars, serializeAttempt, submitCapitalCheckpoint, submitFlagCheckpoint, submitGuess, utcDateKey, type DailyPuzzleState } from "@geoapp/game-engine";
import { fetchTodayDailyPlayPacket } from "./src/api/dailyPuzzleClient";
import { RouteMap } from "./src/map/RouteMap";
import { AttemptResultSummary } from "./src/results/AttemptResultSummary";
import { loadDailyAttempt, saveDailyAttempt } from "./src/storage/localProgress";

type ActiveCheckpoint = {
  countryId: string;
  kind: "flag" | "capital";
} | null;

type CheckpointFeedback = {
  countryId: string;
  kind: "flag" | "capital";
  correct: boolean;
} | null;

export default function App() {
  const today = useMemo(() => utcDateKey(), []);
  const [guess, setGuess] = useState("");
  const [countrySuggestionsOpen, setCountrySuggestionsOpen] = useState(false);
  const [activeCheckpoint, setActiveCheckpoint] = useState<ActiveCheckpoint>(null);
  const [checkpointFeedback, setCheckpointFeedback] = useState<CheckpointFeedback>(null);
  const [capitalQuery, setCapitalQuery] = useState("");
  const [focusedCountryId, setFocusedCountryId] = useState<string | null>(null);
  const [cameraTargetCountryId, setCameraTargetCountryId] = useState<string | null>(null);
  const [cameraRevision, setCameraRevision] = useState(0);
  const [mapZoom, setMapZoom] = useState(1);
  const [mapGestureActive, setMapGestureActive] = useState(false);
  const [state, setState] = useState<DailyPuzzleState | null>(null);
  const [loadStatus, setLoadStatus] = useState("Loading today's Daily Puzzle...");
  const checkpointAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (checkpointAdvanceTimer.current) clearTimeout(checkpointAdvanceTimer.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadPuzzle() {
      try {
        const packet = await fetchTodayDailyPlayPacket();
        if (cancelled) return;

        if (
          packet.requiredDataVersion.countries !== gameDataVersion.countries ||
          packet.requiredDataVersion.adjacency !== gameDataVersion.adjacency ||
          packet.requiredDataVersion.assets !== gameDataVersion.assets ||
          packet.requiredDataVersion.scoring !== gameDataVersion.scoring
        ) {
          setLoadStatus("Update Geoapp to load today's Daily Puzzle.");
          return;
        }

        const savedAttempt = deserializeAttempt(await loadDailyAttempt(today));
        setState(
          createState({
            puzzle: packet.puzzle,
            countries: fixtureCountries,
            adjacency: fixtureAdjacency,
            scoring: packet.scoring,
            attempt: savedAttempt,
            date: today
          })
        );
      } catch (error) {
        if (!cancelled) {
          setLoadStatus(error instanceof Error ? error.message : "Unable to load today's Daily Puzzle.");
        }
      }
    }

    loadPuzzle();

    return () => {
      cancelled = true;
    };
  }, [today]);

  if (!state) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.panel}>
          <Text style={styles.eyebrow}>Geoapp</Text>
          <Text style={styles.title}>Daily Route</Text>
          <Text style={styles.feedback}>{loadStatus}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const loadedState = state;
  const usedGuesses = loadedState.attempt.guesses.length;
  const locked = loadedState.attempt.status !== "in-progress";
  const normalizedGuess = guess.trim().toLowerCase();
  const guessedCountry = fixtureCountries.find((country) => country.name.toLowerCase() === normalizedGuess) ?? null;
  const countryOptions = fixtureCountries.filter((country) => country.name.toLowerCase().includes(normalizedGuess));

  function countryName(countryId: string): string {
    return fixtureCountries.find((country) => country.id === countryId)?.name ?? countryId;
  }

  function handleFocusCountry(countryId: string) {
    setFocusedCountryId(countryId);
  }

  function handleInspectCountry(countryId: string) {
    setFocusedCountryId(countryId);
    setCameraTargetCountryId(countryId);
    setMapZoom((currentZoom) => Math.max(currentZoom, 1.4));
    setCameraRevision((revision) => revision + 1);
  }

  function handleResetMap() {
    setCameraTargetCountryId(null);
    setMapZoom(1);
    setCameraRevision((revision) => revision + 1);
  }

  async function handleGuess(rawGuess: string) {
    const nextState = submitGuess(loadedState, rawGuess);
    await saveDailyAttempt(today, serializeAttempt(nextState.attempt));
    setState(nextState);
    const latestGuess = nextState.attempt.guesses.at(-1)?.countryId ?? focusedCountryId;
    setFocusedCountryId(latestGuess);
    setCameraTargetCountryId(null);
    setCameraRevision((revision) => revision + 1);
    setGuess("");
    setCountrySuggestionsOpen(false);
  }

  async function handleFlagCheckpoint(countryId: string, selectedCountryId: string) {
    const nextState = submitFlagCheckpoint(loadedState, countryId, selectedCountryId);
    await saveDailyAttempt(today, serializeAttempt(nextState.attempt));
    setState(nextState);
    const nextGuess = nextState.attempt.guesses.find((item) => item.countryId === countryId);
    setCheckpointFeedback({ countryId, kind: "flag", correct: Boolean(nextGuess?.flagCheckpoint?.correct) });
    if (checkpointAdvanceTimer.current) clearTimeout(checkpointAdvanceTimer.current);
    checkpointAdvanceTimer.current = setTimeout(() => {
      setCheckpointFeedback(null);
      setActiveCheckpoint(nextGuess && !nextGuess.capitalCheckpoint ? { countryId, kind: "capital" } : null);
    }, 1300);
  }

  async function handleCapitalCheckpoint(countryId: string, selectedCapital: string) {
    const nextState = submitCapitalCheckpoint(loadedState, countryId, selectedCapital);
    await saveDailyAttempt(today, serializeAttempt(nextState.attempt));
    setState(nextState);
    setCapitalQuery("");
    const nextGuess = nextState.attempt.guesses.find((item) => item.countryId === countryId);
    setCheckpointFeedback({ countryId, kind: "capital", correct: Boolean(nextGuess?.capitalCheckpoint?.correct) });
    if (checkpointAdvanceTimer.current) clearTimeout(checkpointAdvanceTimer.current);
    checkpointAdvanceTimer.current = setTimeout(() => {
      setCheckpointFeedback(null);
      setActiveCheckpoint(nextGuess && !nextGuess.flagCheckpoint ? { countryId, kind: "flag" } : null);
    }, 1300);
  }

  function openCheckpoint(countryId: string, kind: "flag" | "capital") {
    handleInspectCountry(countryId);
    if (checkpointAdvanceTimer.current) clearTimeout(checkpointAdvanceTimer.current);
    setCheckpointFeedback(null);
    setActiveCheckpoint({ countryId, kind });
    setCapitalQuery("");
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView keyboardShouldPersistTaps="handled" scrollEnabled={!mapGestureActive}>
        <View style={[styles.panel, styles.headerPanel]}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Daily Route</Text>
            <Text style={styles.status}>{headerStatusLabel(loadedState)}</Text>
          </View>

          <View style={styles.routeRow}>
            <GivenCountry label="Start" name={countryName(loadedState.puzzle.startCountryId)} />
            <Text style={styles.arrow}>to</Text>
            <GivenCountry label="Destination" name={countryName(loadedState.puzzle.destinationCountryId)} />
          </View>

          {locked ? (
            <AttemptResultSummary state={loadedState} />
          ) : (
            <View style={styles.countrySelect}>
              <Text style={styles.label}>Country Select</Text>
              <View style={styles.guessInputRow}>
                <TextInput
                  value={guess}
                  onChangeText={(nextGuess) => {
                    setGuess(nextGuess);
                    setCountrySuggestionsOpen(nextGuess.trim().length > 0);
                  }}
                  onFocus={() => {
                    if (normalizedGuess.length > 0) setCountrySuggestionsOpen(true);
                  }}
                  placeholder="Type a country"
                  placeholderTextColor="#8f95b2"
                  autoCapitalize="words"
                  editable={!locked}
                  style={styles.input}
                />
                <Pressable disabled={locked || !guessedCountry} onPress={() => guessedCountry && handleGuess(guessedCountry.name)} style={({ pressed }) => [styles.guessButton, locked || !guessedCountry ? styles.guessButtonDisabled : null, pressed ? styles.guessButtonPressed : null]}>
                  <Text style={styles.guessButtonText}>
                    Guess ({usedGuesses}/{loadedState.puzzle.guessLimit})
                  </Text>
                </Pressable>
              </View>

              {countrySuggestionsOpen && normalizedGuess.length > 0 && !locked ? (
                <View style={styles.suggestionsOverlay}>
                  <ScrollView keyboardShouldPersistTaps="handled">
                    {countryOptions.map((country) => (
                      <Pressable
                        key={country.id}
                        onPress={() => {
                          setGuess(country.name);
                          setCountrySuggestionsOpen(false);
                        }}
                        style={styles.suggestion}
                      >
                        <Text style={styles.suggestionText}>{country.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ) : null}
            </View>
          )}
        </View>

        <View style={[styles.panel, styles.mapPanel]}>
          <RouteMap
            state={loadedState}
            focusedCountryId={focusedCountryId}
            cameraTargetCountryId={cameraTargetCountryId}
            cameraRevision={cameraRevision}
            zoom={mapZoom}
            onFocusCountry={handleFocusCountry}
            onZoomIn={() => setMapZoom((currentZoom) => Math.min(2.5, Math.round((currentZoom + 0.25) * 100) / 100))}
            onZoomOut={() => setMapZoom((currentZoom) => Math.max(0.5, Math.round((currentZoom - 0.25) * 100) / 100))}
            onResetMap={handleResetMap}
            onGlobeGestureStart={() => setMapGestureActive(true)}
            onGlobeGestureEnd={() => setMapGestureActive(false)}
          />
        </View>

        <View style={[styles.panel, styles.guessListPanel]}>
          <Text style={styles.sectionTitle}>Guess List</Text>
          {loadedState.attempt.guesses.length === 0 ? <Text style={styles.empty}>No guesses yet.</Text> : null}
          {loadedState.attempt.guesses.map((item, index) => {
            const stars = routeGuessStars(item);
            const checkpointOpen = activeCheckpoint?.countryId === item.countryId;
            return (
              <View key={item.countryId}>
                <Pressable
                  onPress={() => {
                    handleInspectCountry(item.countryId);
                  }}
                  style={({ pressed }) => [styles.guessRow, index === 0 ? styles.firstGuessRow : null, pressed ? styles.guessRowPressed : null]}
                >
                  <Text style={styles.guessNumber}>{index + 1}.</Text>
                  <View style={styles.guessSummary}>
                    <Text numberOfLines={1} ellipsizeMode="tail" style={styles.guessName}>{item.countryName}</Text>
                    {!item.active ? <Text style={styles.inactiveLabel}>Inactive</Text> : null}
                  </View>
                  {item.active ? (
                    <View style={styles.checkpointControls}>
                      <Pressable disabled={Boolean(item.flagCheckpoint)} onPress={() => openCheckpoint(item.countryId, "flag")} style={[styles.checkpointButton, item.flagCheckpoint ? styles.checkpointButtonDone : null]}>
                        <Text style={styles.checkpointButtonText}>{item.flagCheckpoint ? flagEmojiForCountryId(loadedState, item.flagCheckpoint.answerCountryId) : "Flag"}</Text>
                      </Pressable>
                      <Pressable disabled={Boolean(item.capitalCheckpoint)} onPress={() => openCheckpoint(item.countryId, "capital")} style={[styles.checkpointButton, item.capitalCheckpoint ? styles.checkpointButtonDone : null]}>
                        <Text style={styles.checkpointButtonText}>{item.capitalCheckpoint?.answerCapital ?? "Capital"}</Text>
                      </Pressable>
                    </View>
                  ) : null}
                  <Text style={styles.starRating}>{"★".repeat(stars)}{"☆".repeat(3 - stars)}</Text>
                </Pressable>
                {checkpointOpen ? (
                  <CheckpointPanel
                    state={loadedState}
                    countryId={item.countryId}
                    kind={activeCheckpoint.kind}
                    capitalQuery={capitalQuery}
                    feedback={checkpointFeedback}
                    onCapitalQueryChange={setCapitalQuery}
                    onFlagAttempt={handleFlagCheckpoint}
                    onCapitalAttempt={handleCapitalCheckpoint}
                    onClose={() => {
                      if (checkpointAdvanceTimer.current) clearTimeout(checkpointAdvanceTimer.current);
                      setCheckpointFeedback(null);
                      setActiveCheckpoint(null);
                    }}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function CheckpointPanel(props: {
  state: DailyPuzzleState;
  countryId: string;
  kind: "flag" | "capital";
  capitalQuery: string;
  feedback: CheckpointFeedback;
  onCapitalQueryChange: (query: string) => void;
  onFlagAttempt: (countryId: string, selectedCountryId: string) => void;
  onCapitalAttempt: (countryId: string, selectedCapital: string) => void;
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
            <Pressable key={option.id} onPress={() => props.onFlagAttempt(props.countryId, option.id)} style={styles.flagOption}>
              <View style={styles.flagTokenFrame}>
                <Text style={styles.flagToken}>{flagEmoji(option)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : (
        <View>
          <TextInput value={props.capitalQuery} onChangeText={props.onCapitalQueryChange} placeholder="Type a capital" placeholderTextColor="#8f95b2" editable={!attempted} style={styles.input} />
          {!attempted && props.capitalQuery.trim().length > 0 ? (
            <View style={styles.capitalOptions}>
              {capitalCheckpointOptions(props.state, props.capitalQuery).map((capital) => (
                <Pressable key={capital} onPress={() => props.onCapitalAttempt(props.countryId, capital)} style={styles.capitalOption}>
                  <Text style={styles.capitalOptionText}>{capital}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

function flagEmojiForCountryId(state: DailyPuzzleState, countryId: string): string {
  const country = state.countries.find((item) => item.id === countryId);
  return country ? flagEmoji(country) : String.fromCodePoint(0x2691);
}

function flagEmoji(country: { aliases: string[]; flagAssetKey: string }): string {
  const alpha2 = country.aliases.find((alias) => /^[A-Z]{2}$/.test(alias));
  if (!alpha2) return String.fromCodePoint(0x2691);
  return [...alpha2].map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0))).join("");
}

function headerStatusLabel(state: DailyPuzzleState): string {
  const result = state.attempt.result;
  if (result?.status === "completed") return `Score ${result.puzzleScore}`;
  if (result?.status === "failed") return "Review Mode";
  return state.attempt.status.replace("-", " ");
}

function GivenCountry(props: { label: string; name: string }) {
  return (
    <View style={styles.givenCountry}>
      <Text style={styles.label}>{props.label}</Text>
      <Text style={styles.givenName}>{props.name}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#080817"
  },
  panel: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 8,
    backgroundColor: "#151528",
    padding: 16,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3
  },
  headerPanel: {
    zIndex: 30,
    elevation: 30
  },
  mapPanel: {
    padding: 0,
    overflow: "hidden"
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
    fontWeight: "700",
    textTransform: "uppercase"
  },
  title: {
    color: "#f4fffb",
    fontSize: 28,
    fontWeight: "800",
    flexShrink: 1
  },
  status: {
    borderRadius: 999,
    backgroundColor: "#27213f",
    color: "#ddd6fe",
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "capitalize",
    alignSelf: "center"
  },
  routeRow: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  givenCountry: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#353254",
    backgroundColor: "#101023",
    padding: 12
  },
  label: {
    color: "#a8acc8",
    fontSize: 12,
    fontWeight: "700"
  },
  givenName: {
    marginTop: 4,
    color: "#f4fffb",
    fontSize: 18,
    fontWeight: "800"
  },
  arrow: {
    color: "#a8acc8",
    fontSize: 12,
    fontWeight: "700"
  },
  guessInputRow: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  countrySelect: {
    marginTop: 16,
    position: "relative",
    zIndex: 20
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
  guessButton: {
    minHeight: 44,
    minWidth: 116,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#a855f7",
    paddingHorizontal: 12
  },
  guessButtonPressed: {
    backgroundColor: "#9333ea"
  },
  guessButtonDisabled: {
    opacity: 0.45
  },
  guessButtonText: {
    color: "#080817",
    fontSize: 14,
    fontWeight: "800"
  },
  suggestionsOverlay: {
    position: "absolute",
    top: 66,
    left: 0,
    right: 126,
    maxHeight: 216,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#353254",
    overflow: "hidden",
    backgroundColor: "#101023",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 16,
    zIndex: 60,
    elevation: 60
  },
  suggestion: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#353254",
    backgroundColor: "#101023"
  },
  suggestionText: {
    color: "#eef2ff",
    fontWeight: "700"
  },
  feedback: {
    marginTop: 12,
    color: "#d7d9ea"
  },
  sectionTitle: {
    color: "#f4fffb",
    fontSize: 18,
    fontWeight: "800"
  },
  empty: {
    marginTop: 8,
    color: "#a8acc8"
  },
  guessListPanel: {
    marginBottom: 24
  },
  guessRow: {
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#353254",
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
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
  capitalOptions: {
    marginTop: 8,
    maxHeight: 180,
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
  },
});
