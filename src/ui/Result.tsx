import { useState } from "react";
import { country, flagUrl, shortestRoute } from "../game/countries";
import { crossings, rank, score, shareText, type Journey } from "../game/journey";
import { shareResult } from "../share";
import { GameLinks } from "./GameLinks";
import { ShareIcon } from "./icons";
import { Stamp } from "./Stamp";

type Props = { journey: Journey; streak: number; date: string; onExplore: () => void; onPractice: () => void; onPast: (() => void) | null; onHome: (() => void) | null };

export function Result({ journey, streak, date, onExplore, onPractice, onPast, onHome }: Props) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState<string | null>(null);
  const { total, route, knowledge, penalty, correct, asked } = score(journey);
  const { puzzle, par, visits, outcome } = journey;
  const arrived = outcome === "arrived";
  const taken = crossings(journey);
  const shortest = shortestRoute(puzzle.from, puzzle.to)!;
  const toLearn = visits.filter((v) => !v.flag || !v.capital);
  const answered = visits.filter((v) => v.capital !== null);

  const share = async () => {
    const text = shareText(journey, location.href.split(/[?#]/)[0]);
    const outcome = await shareResult(text, matchMedia("(pointer: coarse)").matches);
    if (outcome === "blocked") setManual(text);
    if (outcome !== "copied") return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="result">
      {onHome && puzzle.number !== null && (
        <p className="kicker">Past trip #{puzzle.number}<span>{new Date(`${puzzle.key}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</span></p>
      )}
      <div className="score-row">
        <div>
          <h1>{rank(journey)}</h1>
          <p className="lead">
            {arrived
              ? taken === par ? `You found a shortest route: ${par} crossings.` : `You made it in ${taken} crossings. The shortest is ${par}.`
              : `${country(puzzle.to).name} will have to wait.`}
          </p>
        </div>
        <p className="score" aria-label={`Score ${total} out of 100`}>{total}<small>/100</small></p>
      </div>

      {answered.length > 0 && (
        <div className="stamps">{answered.map((v) => <Stamp key={v.id} id={v.id} date={date} complete={!!(v.flag && v.capital)} />)}</div>
      )}

      <div className="actions">
        <button className="button primary" onClick={share}><ShareIcon />{copied ? "Copied" : "Share result"}</button>
        <button className="button" onClick={onPractice}>Practice trip</button>
      </div>
      <button className="button" onClick={onExplore}>Explore the map</button>

      {manual && (
        <label className="manual-copy">
          Your browser blocked sharing. Copy your result from here:
          <textarea readOnly rows={5} value={manual} onFocus={(event) => event.target.select()} />
        </label>
      )}

      <dl className="breakdown">
        <div><dt>Route</dt><dd>{route} of 40</dd></div>
        <div><dt>Flags and capitals{asked > 0 && `, ${correct} of ${asked} right`}</dt><dd>{knowledge} of 60</dd></div>
        {penalty > 0 && <div><dt>Wrong borders and hints</dt><dd>−{penalty}</dd></div>}
        {streak > 1 && <div><dt>Streak</dt><dd>{streak} days</dd></div>}
      </dl>

      {(!arrived || taken > par) && (
        <section>
          <h2>A shortest route</h2>
          <p>{shortest.map((id) => country(id).name).join(" → ")}</p>
        </section>
      )}

      {toLearn.length > 0 && (
        <section>
          <h2>Worth remembering</h2>
          <ul className="learn">
            {toLearn.map((v) => (
              <li key={v.id}>
                <img src={flagUrl(v.id)} alt={`Flag of ${country(v.id).name}`} />
                <span><b>{country(v.id).name}</b>{country(v.id).capital}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <GameLinks />

      {!onHome && <p className="quiet">The next daily trip leaves at midnight.</p>}
      {(onHome || onPast) && (
        <div className="minor-actions">
          {onHome && <button className="text-button" onClick={onHome}>Back to today's trip</button>}
          {onPast && <button className="text-button" onClick={onPast}>Past trips</button>}
        </div>
      )}
    </div>
  );
}
