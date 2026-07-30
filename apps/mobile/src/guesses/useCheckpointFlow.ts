import { useEffect, useRef, useState } from "react";
import type { CountryId } from "@geoapp/contracts";
import { serializeAttempt, submitCapitalCheckpoint, submitFlagCheckpoint, type DailyPuzzleState } from "@geoapp/game-engine";

export type ActiveCheckpoint = {
  countryId: CountryId;
  kind: "flag" | "capital";
} | null;

export type CheckpointFeedback = {
  countryId: CountryId;
  kind: "flag" | "capital";
  correct: boolean;
} | null;

type CheckpointFlowOptions = {
  state: DailyPuzzleState | null;
  date: string;
  onStateChange: (state: DailyPuzzleState) => void;
  onInspectCountry: (countryId: CountryId) => void;
  saveAttempt: (date: string, serializedAttempt: string) => Promise<void>;
};

export function useCheckpointFlow(options: CheckpointFlowOptions) {
  const [activeCheckpoint, setActiveCheckpoint] = useState<ActiveCheckpoint>(null);
  const [checkpointFeedback, setCheckpointFeedback] = useState<CheckpointFeedback>(null);
  const [capitalQuery, setCapitalQuery] = useState("");
  const checkpointAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (checkpointAdvanceTimer.current) clearTimeout(checkpointAdvanceTimer.current);
    };
  }, []);

  async function handleFlagCheckpoint(countryId: CountryId, selectedCountryId: CountryId) {
    if (!options.state) return;
    const nextState = submitFlagCheckpoint(options.state, countryId, selectedCountryId);
    await options.saveAttempt(options.date, serializeAttempt(nextState.attempt));
    options.onStateChange(nextState);
    const nextGuess = nextState.attempt.guesses.find((item) => item.countryId === countryId);
    setCheckpointFeedback({ countryId, kind: "flag", correct: Boolean(nextGuess?.flagCheckpoint?.correct) });
    advanceAfterFeedback(() => {
      setActiveCheckpoint(nextGuess && !nextGuess.capitalCheckpoint ? { countryId, kind: "capital" } : null);
    });
  }

  async function handleCapitalCheckpoint(countryId: CountryId, selectedCapital: string) {
    if (!options.state) return;
    const nextState = submitCapitalCheckpoint(options.state, countryId, selectedCapital);
    await options.saveAttempt(options.date, serializeAttempt(nextState.attempt));
    options.onStateChange(nextState);
    setCapitalQuery("");
    const nextGuess = nextState.attempt.guesses.find((item) => item.countryId === countryId);
    setCheckpointFeedback({ countryId, kind: "capital", correct: Boolean(nextGuess?.capitalCheckpoint?.correct) });
    advanceAfterFeedback(() => {
      setActiveCheckpoint(nextGuess && !nextGuess.flagCheckpoint ? { countryId, kind: "flag" } : null);
    });
  }

  function openCheckpoint(countryId: CountryId, kind: "flag" | "capital") {
    options.onInspectCountry(countryId);
    clearAdvanceTimer();
    setCheckpointFeedback(null);
    setActiveCheckpoint({ countryId, kind });
    setCapitalQuery("");
  }

  function closeCheckpoint() {
    clearAdvanceTimer();
    setCheckpointFeedback(null);
    setActiveCheckpoint(null);
  }

  function advanceAfterFeedback(callback: () => void) {
    clearAdvanceTimer();
    checkpointAdvanceTimer.current = setTimeout(() => {
      setCheckpointFeedback(null);
      callback();
    }, 1300);
  }

  function clearAdvanceTimer() {
    if (checkpointAdvanceTimer.current) clearTimeout(checkpointAdvanceTimer.current);
  }

  return {
    activeCheckpoint,
    checkpointFeedback,
    capitalQuery,
    setCapitalQuery,
    openCheckpoint,
    closeCheckpoint,
    handleFlagCheckpoint,
    handleCapitalCheckpoint
  };
}
