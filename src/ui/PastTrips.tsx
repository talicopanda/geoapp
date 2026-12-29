import { useState } from "react";
import { country, crossingsBetween } from "../game/countries";
import { dailyPuzzle, dateOfIndex, dayIndex, type Puzzle } from "../game/daily";
import { bestScore, type Progress } from "../game/progress";
import { Sheet } from "./Sheet";

const PAGE = 30;
const show = (key: string, options: Intl.DateTimeFormatOptions) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", options);

type Props = { progress: Progress; today: string; onPlay: (puzzle: Puzzle) => void; onClose: () => void };

export function PastTrips({ progress, today, onPlay, onClose }: Props) {
  const [shown, setShown] = useState(PAGE);
  const total = Math.max(0, dayIndex(today));
  const months = new Map<string, Puzzle[]>();
  for (let day = total - 1; day >= Math.max(0, total - shown); day--) {
    const puzzle = dailyPuzzle(dateOfIndex(day));
    const month = show(puzzle.key, { month: "long", year: "numeric" });
    months.set(month, [...(months.get(month) ?? []), puzzle]);
  }
  return (
    <Sheet title="Past trips" onClose={onClose}>
      <p className="quiet">Catch up on days you missed, or try one again. Past trips earn stamps, but don't change your streak or average.</p>
      {[...months].map(([month, puzzles]) => (
        <section key={month} className="month">
          <h3>{month}</h3>
          <ul>
            {puzzles.map((puzzle) => {
              const best = bestScore(progress, puzzle.key);
              return (
                <li key={puzzle.key}>
                  <button className="past-trip" onClick={() => onPlay(puzzle)}>
                    <span className="past-date"><b>{show(puzzle.key, { day: "numeric" })}</b>{show(puzzle.key, { weekday: "short" })}</span>
                    <span className="past-route">
                      <b>{country(puzzle.from).name} → {country(puzzle.to).name}</b>
                      Trip #{puzzle.number}, {crossingsBetween(puzzle.from, puzzle.to)} crossings
                    </span>
                    {best === null ? <span className="past-play">Play</span> : <span className="past-score">{best}<small>/100</small></span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {shown < total && <button className="button" onClick={() => setShown(shown + PAGE)}>Show earlier trips</button>}
    </Sheet>
  );
}
