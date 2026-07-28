import { useEffect, useMemo, useState } from "react";
import { Alert, FlatList, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { fixtureAdjacency, fixtureCountries, gameDataVersion } from "@geoapp/game-data";
import { createState, deserializeAttempt, serializeAttempt, submitGuess, utcDateKey, visibleCountries, type DailyPuzzleState } from "@geoapp/game-engine";
import { fetchTodayDailyPlayPacket } from "./src/api/dailyPuzzleClient";
import { loadDailyAttempt, saveDailyAttempt } from "./src/storage/localProgress";

export default function App() {
  const today = useMemo(() => utcDateKey(), []);
  const [guess, setGuess] = useState("");
  const [state, setState] = useState<DailyPuzzleState | null>(null);
  const [loadStatus, setLoadStatus] = useState("Loading today's Daily Puzzle...");

  useEffect(() => {
    let cancelled = false;

    async function loadPuzzle() {
      try {
        const packet = await fetchTodayDailyPlayPacket();
        if (cancelled) return;

        if (packet.requiredDataVersion.countries !== gameDataVersion.countries || packet.requiredDataVersion.adjacency !== gameDataVersion.adjacency) {
          setLoadStatus("Update Geoapp to load today's Daily Puzzle.");
          return;
        }

        const savedAttempt = deserializeAttempt(await loadDailyAttempt(today));
        setState(
          createState({
            puzzle: packet.puzzle,
            countries: fixtureCountries,
            adjacency: fixtureAdjacency,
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
          <Text style={styles.title}>Daily Route Puzzle</Text>
          <Text style={styles.feedback}>{loadStatus}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const loadedState = state;
  const usedGuesses = loadedState.attempt.guesses.length;
  const locked = loadedState.attempt.status !== "in-progress";
  const normalizedGuess = guess.trim().toLowerCase();
  const countryOptions = fixtureCountries.filter((country) => country.name.toLowerCase().includes(normalizedGuess));

  function countryName(countryId: string): string {
    return fixtureCountries.find((country) => country.id === countryId)?.name ?? countryId;
  }

  async function handleGuess(rawGuess = guess) {
    const nextState = submitGuess(loadedState, rawGuess);
    await saveDailyAttempt(today, serializeAttempt(nextState.attempt));
    setState(nextState);
    setGuess("");
  }

  return (
    <SafeAreaView style={styles.screen}>
      <FlatList
        data={loadedState.attempt.guesses}
        keyExtractor={(item) => item.countryId}
        ListHeaderComponent={
          <View>
            <View style={styles.panel}>
              <View style={styles.headerRow}>
                <View>
                  <Text style={styles.eyebrow}>UTC Daily {today}</Text>
                  <Text style={styles.title}>Daily Route Puzzle</Text>
                </View>
                <Text style={styles.status}>{loadedState.attempt.status.replace("-", " ")}</Text>
              </View>

              <View style={styles.routeRow}>
                <GivenCountry label="Start" name={countryName(loadedState.puzzle.startCountryId)} />
                <Text style={styles.arrow}>to</Text>
                <GivenCountry label="Destination" name={countryName(loadedState.puzzle.destinationCountryId)} />
              </View>

              <View style={styles.budgetRow}>
                <Text style={styles.label}>Guess budget</Text>
                <Text style={styles.budget}>
                  {usedGuesses} / {loadedState.puzzle.guessLimit}
                </Text>
              </View>

              <View style={styles.countrySelect}>
                <Text style={styles.label}>Country Select</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    value={guess}
                    onChangeText={setGuess}
                    placeholder="Type a country"
                  placeholderTextColor="#8f95b2"
                    autoCapitalize="words"
                    editable={!locked}
                    style={styles.input}
                  />
                  <Pressable disabled={locked} onPress={() => handleGuess()} style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, locked && styles.disabledButton]}>
                    <Text style={styles.buttonText}>Guess</Text>
                  </Pressable>
                </View>

                {normalizedGuess.length > 0 && !locked ? (
                  <View style={styles.suggestionsOverlay}>
                    <ScrollView keyboardShouldPersistTaps="handled">
                      {countryOptions.map((country) => (
                        <Pressable key={country.id} onPress={() => handleGuess(country.name)} style={styles.suggestion}>
                          <Text style={styles.suggestionText}>{country.name}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
              </View>

              <Text accessibilityLiveRegion="polite" style={styles.feedback}>
                {loadedState.attempt.message}
              </Text>
            </View>

            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Visible Countries</Text>
              <View style={styles.mapGrid}>
                {visibleCountries(loadedState).map((country) => {
                  const routeGuess = loadedState.attempt.guesses.find((item) => item.countryId === country.id);
                  const visibility = routeGuess?.routeFeedback ?? "given";
                  return (
                    <View key={country.id} style={[styles.countryTile, styles[visibility]]}>
                      <Text style={styles.countryText}>{country.name}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Guess List</Text>
              {loadedState.attempt.guesses.length === 0 ? <Text style={styles.empty}>No guesses yet.</Text> : null}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => Alert.alert(item.countryName, item.active ? "Active route country" : "Inactive route guess")} style={styles.guessRow}>
            <Text style={styles.guessName}>{item.countryName}</Text>
            <Text style={item.active ? styles.activeText : styles.inactiveText}>
              {item.routeFeedback} · {item.active ? "Active *" : "Inactive"}
            </Text>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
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
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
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
    marginTop: 4,
    color: "#f4fffb",
    fontSize: 28,
    fontWeight: "800"
  },
  status: {
    borderRadius: 999,
    backgroundColor: "#27213f",
    color: "#ddd6fe",
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "capitalize"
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
  budgetRow: {
    marginVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  budget: {
    color: "#f4fffb",
    fontSize: 18,
    fontWeight: "800"
  },
  countrySelect: {
    position: "relative",
    zIndex: 20
  },
  inputRow: {
    marginTop: 6,
    flexDirection: "row",
    gap: 8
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
  button: {
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: "#c4b5fd",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16
  },
  buttonPressed: {
    backgroundColor: "#a78bfa"
  },
  disabledButton: {
    backgroundColor: "#34344a"
  },
  buttonText: {
    color: "#100b1f",
    fontWeight: "800"
  },
  suggestionsOverlay: {
    position: "absolute",
    top: 66,
    left: 0,
    right: 0,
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
    elevation: 8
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
  mapGrid: {
    marginTop: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  countryTile: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  given: {
    borderColor: "#6b7280",
    backgroundColor: "#1b1b2f"
  },
  optimal: {
    borderColor: "#93c5fd",
    backgroundColor: "#172544"
  },
  viable: {
    borderColor: "#fbbf24",
    backgroundColor: "#3a2d12"
  },
  stranded: {
    borderColor: "#fb7185",
    backgroundColor: "#3d1820"
  },
  countryText: {
    color: "#f4fffb",
    fontWeight: "700"
  },
  empty: {
    marginTop: 8,
    color: "#a8acc8"
  },
  guessRow: {
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 8,
    backgroundColor: "#151528",
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between"
  },
  guessName: {
    color: "#f4fffb",
    fontWeight: "800"
  },
  activeText: {
    color: "#bfdbfe",
    fontWeight: "800"
  },
  inactiveText: {
    color: "#fde68a",
    fontWeight: "800"
  }
});
