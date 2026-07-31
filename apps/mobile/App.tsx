import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { fixtureAdjacency, fixtureCountries, gameDataVersion } from "@geoapp/game-data";
import type { RouteHintKind } from "@geoapp/contracts";
import { createState, deserializeAttempt, serializeAttempt, submitGuess, submitRouteHint, utcDateKey, type DailyPuzzleState } from "@geoapp/game-engine";
import { fetchTodayDailyPlayPacket } from "./src/api/dailyPuzzleClient";
import { GuessList } from "./src/guesses/GuessList";
import { useCheckpointFlow } from "./src/guesses/useCheckpointFlow";
import { RouteHints } from "./src/hints/RouteHints";
import { RouteMap } from "./src/map/RouteMap";
import { useDailyReminderAutoRegistration } from "./src/notifications/useDailyReminderAutoRegistration";
import { AttemptResultSummary } from "./src/results/AttemptResultSummary";
import { clearAllDailyAttempts, loadDailyAttempt, saveDailyAttempt } from "./src/storage/localProgress";

export default function App() {
  useDailyReminderAutoRegistration();

  const today = useMemo(() => utcDateKey(), []);
  const [guess, setGuess] = useState("");
  const [countrySuggestionsOpen, setCountrySuggestionsOpen] = useState(false);
  const [focusedCountryId, setFocusedCountryId] = useState<string | null>(null);
  const [cameraTargetCountryId, setCameraTargetCountryId] = useState<string | null>(null);
  const [cameraRevision, setCameraRevision] = useState(0);
  const [mapZoom, setMapZoom] = useState(1);
  const [mapGestureActive, setMapGestureActive] = useState(false);
  const [state, setState] = useState<DailyPuzzleState | null>(null);
  const [loadStatus, setLoadStatus] = useState("Loading today's Daily Puzzle...");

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
            hints: packet.hints,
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

  const checkpointFlow = useCheckpointFlow({
    state,
    date: today,
    onStateChange: setState,
    onInspectCountry: handleInspectCountry,
    saveAttempt: saveDailyAttempt
  });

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

  async function handleRouteHint(kind: RouteHintKind) {
    const nextState = submitRouteHint(loadedState, kind);
    await saveDailyAttempt(today, serializeAttempt(nextState.attempt));
    setState(nextState);
    const latestHint = nextState.attempt.hints.length > loadedState.attempt.hints.length ? nextState.attempt.hints.at(-1) : null;
    const hintedCountryId = latestHint?.countryIds[0] ?? null;
    if (latestHint?.kind === "shortest-path" && hintedCountryId) {
      setFocusedCountryId(hintedCountryId);
      setCameraTargetCountryId(hintedCountryId);
      setCameraRevision((revision) => revision + 1);
    } else if (latestHint?.kind === "letter-shape" && hintedCountryId) {
      setFocusedCountryId(null);
      setCameraTargetCountryId(hintedCountryId);
      setCameraRevision((revision) => revision + 1);
    } else {
      setFocusedCountryId(null);
    }
  }

  async function handleResetLocalProgress() {
    await clearAllDailyAttempts();
    setGuess("");
    setCountrySuggestionsOpen(false);
    setFocusedCountryId(null);
    setCameraTargetCountryId(null);
    setCameraRevision((revision) => revision + 1);
    setMapZoom(1);
    checkpointFlow.closeCheckpoint();
    setState(
      createState({
        puzzle: loadedState.puzzle,
        countries: loadedState.countries,
        adjacency: loadedState.adjacency,
        scoring: loadedState.scoring,
        hints: loadedState.hints,
        date: today
      })
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.keyboardAvoider}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" scrollEnabled={!mapGestureActive}>
        <View style={[styles.panel, styles.headerPanel]}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Daily Route</Text>
            <Text style={styles.status}>{headerStatusLabel(loadedState)}</Text>
          </View>
          {__DEV__ ? (
            <Pressable onPress={handleResetLocalProgress} style={({ pressed }) => [styles.devResetButton, pressed ? styles.devResetButtonPressed : null]}>
              <Text style={styles.devResetButtonText}>Reset local progress</Text>
            </Pressable>
          ) : null}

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
          {!locked ? <RouteHints state={loadedState} onUseHint={handleRouteHint} /> : null}
        </View>

        <View style={[styles.panel, styles.mapPanel]}>
          <RouteMap
            state={loadedState}
            focusedCountryId={focusedCountryId}
            cameraTargetCountryId={cameraTargetCountryId}
            cameraRevision={cameraRevision}
            zoom={mapZoom}
            onFocusCountry={handleFocusCountry}
            onZoomIn={() => setMapZoom((currentZoom) => Math.min(5, Math.round((currentZoom + 0.25) * 100) / 100))}
            onZoomOut={() => setMapZoom((currentZoom) => Math.max(0.5, Math.round((currentZoom - 0.25) * 100) / 100))}
            onResetMap={handleResetMap}
            onGlobeGestureStart={() => setMapGestureActive(true)}
            onGlobeGestureEnd={() => setMapGestureActive(false)}
          />
        </View>

        <View style={styles.panel}>
          <GuessList
            state={loadedState}
            activeCheckpoint={checkpointFlow.activeCheckpoint}
            checkpointFeedback={checkpointFlow.checkpointFeedback}
            capitalQuery={checkpointFlow.capitalQuery}
            onCapitalQueryChange={checkpointFlow.setCapitalQuery}
            onInspectCountry={handleInspectCountry}
            onOpenCheckpoint={checkpointFlow.openCheckpoint}
            onFlagAttempt={checkpointFlow.handleFlagCheckpoint}
            onCapitalAttempt={checkpointFlow.handleCapitalCheckpoint}
            onCloseCheckpoint={checkpointFlow.closeCheckpoint}
          />
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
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
  keyboardAvoider: {
    flex: 1
  },
  scrollContent: {
    paddingBottom: 28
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
  devResetButton: {
    marginTop: 12,
    alignSelf: "flex-start",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#4c416f",
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  devResetButtonPressed: {
    backgroundColor: "#27213f"
  },
  devResetButtonText: {
    color: "#c4b5fd",
    fontSize: 12,
    fontWeight: "800"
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
  }
});
