import { country } from "../game/countries";
import { hashSeed } from "../game/random";

const SHAPES = [
  <><circle cx="70" cy="50" r="46" /><circle cx="70" cy="50" r="40" className="thin" /></>,
  <><rect x="6" y="14" width="128" height="72" rx="8" /><rect x="12" y="20" width="116" height="60" rx="4" className="thin" /></>,
  <><ellipse cx="70" cy="50" rx="64" ry="42" /><ellipse cx="70" cy="50" rx="57" ry="35" className="thin" /></>,
  <><path d="M34 8h72l30 42-30 42H34L4 50z" /><path d="M37 15h66l25 35-25 35H37L12 50z" className="thin" /></>
];
const ROOM = [68, 104, 96, 96];

export function Stamp({ id, date, complete = true }: { id: string; date?: string; complete?: boolean }) {
  const { name, capital } = country(id);
  const seed = hashSeed(id);
  const shape = seed % SHAPES.length;
  const tilt = ((seed >> 4) % 17) - 8;
  const fit = (text: string, size: number) => Math.min(size, (ROOM[shape] / text.length) * 1.75);
  return (
    <svg viewBox="0 0 140 100" className={`stamp ink-${(seed >> 8) % 4} ${complete ? "" : "partial"}`} style={{ rotate: `${tilt}deg` }} role="img"
      aria-label={complete ? `${name}, stamped` : `${name}, stamp incomplete`}>
      <g fill="none" stroke="currentColor" strokeWidth="3">{SHAPES[shape]}</g>
      <g fill="currentColor" textAnchor="middle" fontWeight="700">
        {date && <text x="70" y="35" fontSize="9" letterSpacing="1">{date}</text>}
        <text x="70" y="55" fontSize={fit(name, 20)}>{name}</text>
        <text x="70" y="69" fontSize={fit(capital, 10)} fontWeight="500">{capital}</text>
      </g>
    </svg>
  );
}
