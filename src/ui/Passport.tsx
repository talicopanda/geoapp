import { flagUrl, reachable } from "../game/countries";
import { isStamped, streak, type Progress } from "../game/progress";
import { Sheet } from "./Sheet";

const REGIONS = [...new Set(reachable.map((c) => c.region))].sort();

export function Passport({ progress, today, onClose }: { progress: Progress; today: string; onClose: () => void }) {
  const { stamps, days } = progress;
  const totals = Object.values(days).map((d) => d.total);
  const stamped = reachable.filter((c) => isStamped(stamps[c.id])).length;
  const average = totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : null;
  return (
    <Sheet title="Passport" onClose={onClose} wide>
      <dl className="stats">
        <div><dd>{stamped}<small> of {reachable.length}</small></dd><dt>countries stamped</dt></div>
        <div><dd>{streak(days, today)}</dd><dt>day streak</dt></div>
        <div><dd>{totals.length}</dd><dt>{totals.length === 1 ? "daily trip" : "daily trips"}</dt></div>
        <div><dd>{average ?? "–"}</dd><dt>average score</dt></div>
      </dl>
      <p className="quiet">Get a country's flag and capital right to stamp it. Practice and past trips count too.</p>
      {REGIONS.map((region) => {
        const list = reachable.filter((c) => c.region === region);
        const visited = list.filter((c) => stamps[c.id]);
        const done = list.filter((c) => isStamped(stamps[c.id])).length;
        return (
          <section key={region} className="region">
            <h3>{region}<span>{done} of {list.length}</span></h3>
            <div className="region-bar"><i style={{ width: `${(done / list.length) * 100}%` }} /></div>
            <ul className="visas">
              {visited.map((c) => {
                const stamp = stamps[c.id];
                return (
                  <li key={c.id} className={isStamped(stamp) ? "visa" : "visa open"}>
                    {stamp.flag ? <img src={flagUrl(c.id)} alt={`Flag of ${c.name}`} loading="lazy" /> : <span className="visa-blank">Flag?</span>}
                    <b>{c.name}</b>
                    <span>{stamp.capital ? c.capital : "Capital?"}</span>
                  </li>
                );
              })}
            </ul>
            {visited.length === 0 && <p className="quiet">Not visited yet.</p>}
          </section>
        );
      })}
    </Sheet>
  );
}
