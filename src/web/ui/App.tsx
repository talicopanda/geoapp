import { FormEvent, useEffect, useMemo, useState } from "react";
import { createState, guessLimitFor, submitGuess, utcDateKey, visibleCountries, type CountryId, type DailyPuzzlePayload, type DailyPuzzleState } from "../../shared/domain/dailyPuzzle";
import { fetchTodayDailyPuzzle } from "../api/dailyPuzzleClient";
import { loadDailyAttempt, saveDailyAttempt } from "../storage/localProgress";

export function App() {
  const today = useMemo(() => utcDateKey(), []);
  const [guess, setGuess] = useState("");
  const [dailyPuzzle, setDailyPuzzle] = useState<DailyPuzzlePayload | null>(null);
  const [state, setState] = useState<DailyPuzzleState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchTodayDailyPuzzle()
      .then((payload) => {
        if (cancelled) return;
        setDailyPuzzle(payload);
        setState(
          createState({
            puzzle: payload.puzzle,
            countries: payload.countries,
            adjacency: payload.adjacency,
            attempt: loadDailyAttempt(today),
            date: today
          })
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof Error ? error.message : "Unable to load today's Daily Puzzle.");
      });

    return () => {
      cancelled = true;
    };
  }, [today]);

  if (loadError) {
    return (
      <main className="app-shell">
        <section className="puzzle-panel" aria-labelledby="puzzle-title">
          <p className="eyebrow">Geoapp</p>
          <h1 id="puzzle-title">Daily Route Puzzle</h1>
          <p className="feedback" role="alert">
            {loadError}
          </p>
        </section>
      </main>
    );
  }

  if (!dailyPuzzle || !state) {
    return (
      <main className="app-shell">
        <section className="puzzle-panel" aria-labelledby="puzzle-title">
          <p className="eyebrow">Geoapp</p>
          <h1 id="puzzle-title">Daily Route Puzzle</h1>
          <p className="feedback" role="status">
            Loading today's Daily Puzzle...
          </p>
        </section>
      </main>
    );
  }

  const loadedState = state;
  const usedGuesses = loadedState.attempt.guesses.length;
  const guessLimit = guessLimitFor(loadedState.puzzle);
  const locked = loadedState.attempt.status !== "in-progress";

  function countryName(countryId: CountryId): string {
    return loadedState.countries.find((country) => country.id === countryId)?.name ?? countryId;
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextState = submitGuess(loadedState, guess);
    saveDailyAttempt(today, nextState.attempt);
    setState(nextState);
    setGuess("");
  }

  return (
    <main className="app-shell">
      <section className="puzzle-panel" aria-labelledby="puzzle-title">
        <div className="topbar">
          <div>
            <p className="eyebrow">UTC Daily {today}</p>
            <h1 id="puzzle-title">Daily Route Puzzle</h1>
          </div>
          <span className="status-pill" data-status={loadedState.attempt.status}>
            {loadedState.attempt.status.replace("-", " ")}
          </span>
        </div>

        <div className="given-countries" aria-label="Given countries">
          <GivenCountry label="Start" name={countryName(loadedState.puzzle.startCountryId)} />
          <div className="connector" aria-hidden="true" />
          <GivenCountry label="Destination" name={countryName(loadedState.puzzle.destinationCountryId)} />
        </div>

        <div className="budget-row">
          <span>Guess budget</span>
          <strong>
            {usedGuesses} / {guessLimit}
          </strong>
        </div>

        <form className="guess-form" onSubmit={onSubmit}>
          <label htmlFor="country-input">Country Select</label>
          <div className="input-row">
            <input
              id="country-input"
              list="country-options"
              autoComplete="off"
              placeholder="Type a country"
              value={guess}
              onChange={(event) => setGuess(event.target.value)}
              disabled={locked}
            />
            <datalist id="country-options">
              {loadedState.countries
                .filter((country) => country.id !== loadedState.puzzle.startCountryId && country.id !== loadedState.puzzle.destinationCountryId)
                .map((country) => (
                  <option key={country.id} value={country.name} />
                ))}
            </datalist>
            <button type="submit" disabled={locked}>
              Guess
            </button>
          </div>
          <p className="feedback" role="status">
            {loadedState.attempt.message}
          </p>
        </form>
      </section>

      <section className="map-panel" aria-labelledby="map-title">
        <div className="section-heading">
          <h2 id="map-title">Map</h2>
          <p>Visible countries</p>
        </div>
        <div className="map-placeholder">
          {visibleCountries(loadedState).map((country) => {
            const guessForCountry = loadedState.attempt.guesses.find((routeGuess) => routeGuess.countryId === country.id);
            const visibility = country.id === loadedState.puzzle.startCountryId || country.id === loadedState.puzzle.destinationCountryId ? "given" : guessForCountry?.active ? "active" : "inactive";
            return (
              <div key={country.id} className={`country-tile ${visibility}`}>
                {country.name}
              </div>
            );
          })}
        </div>
      </section>

      <section className="guess-panel" aria-labelledby="guesses-title">
        <div className="section-heading">
          <h2 id="guesses-title">Guess List</h2>
          <p>{usedGuesses} budget-consuming guesses</p>
        </div>
        <ol className="guess-list">
          {loadedState.attempt.guesses.map((routeGuess) => (
            <li key={routeGuess.countryId} className={`guess-row ${routeGuess.active ? "active" : "inactive"}`}>
              <span>{routeGuess.countryName}</span>
              <span>{routeGuess.active ? "Active *" : "Inactive"}</span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}

function GivenCountry(props: { label: string; name: string }) {
  return (
    <div>
      <span className="label">{props.label}</span>
      <strong>{props.name}</strong>
    </div>
  );
}
