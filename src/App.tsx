import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { country, flagUrl, shortestRoute } from "./game/countries";
import { dailyPuzzle, dateKey, dayIndex, practicePuzzle } from "./game/daily";
import {
  activeHint, answer, crossingNote, crossings, currentVisit, giveUp, guess, here, overseasNote, startJourney, takeHint, ticketsLeft, TICKETS, type Journey, type Visit
} from "./game/journey";
import { finishTrip, isStamped, loadProgress, saveProgress, stampVisit, streak, type Progress } from "./game/progress";
import { Globe, type GlobeHandle } from "./globe/Globe";
import type { Camera, Inset, Scene } from "./globe/renderer";
import { CountryInput } from "./ui/CountryInput";
import { Help } from "./ui/Help";
import { HelpIcon, MinusIcon, PassportIcon, PlusIcon, TargetIcon, TicketIcon } from "./ui/icons";
import { Passport } from "./ui/Passport";
import { PastTrips } from "./ui/PastTrips";
import { Quiz } from "./ui/Quiz";
import { Result } from "./ui/Result";
import { Stamp } from "./ui/Stamp";
import { hasUpdate } from "./update";

/** An answered question, held on screen for a moment. `path` keeps the map there too, even if the trip has moved on. */
type Reveal = { kind: "flag" | "capital"; id: string; picked: string; path: string[]; stamp: { complete: boolean; date: string } | null };
type Notice = { text: string; tone: "bad" | "note" };

const finePointer = () => matchMedia("(pointer: fine)").matches;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const shortDate = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }).toUpperCase();

/** Follows the visible area, so the on-screen keyboard shrinks the globe instead of covering the input. */
function useViewport(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const element = ref.current;
      if (!element) return;
      const keyboard = viewport.scale === 1 && window.innerHeight - viewport.height > 120;
      element.style.height = keyboard ? `${viewport.height}px` : "";
      element.style.top = keyboard ? `${viewport.offsetTop}px` : "";
      element.toggleAttribute("data-short", viewport.height < 520);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);
}

export function App() {
  const [today, setToday] = useState(dateKey);
  const [progress, setProgress] = useState<Progress>(loadProgress);
  /** A practice or past trip, played instead of today's. Kept in memory only. */
  const [extra, setExtra] = useState<Journey | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [lookAt, setLookAt] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"passport" | "past" | "help" | null>(null);
  const [moved, setMoved] = useState(false);
  const [inset, setInset] = useState<Inset>({ top: 0, right: 0, bottom: 0, left: 0 });

  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const globe = useRef<GlobeHandle>(null);
  useViewport(root);

  const daily = progress.journey?.puzzle.key === today ? progress.journey : null;
  const journey = extra ?? daily;
  const playing = !!journey && journey.phase !== "done";
  const puzzle = journey?.puzzle ?? dailyPuzzle(today);

  useEffect(() => saveProgress(progress), [progress]);

  useEffect(() => {
    const check = () => {
      if (!document.hidden && !playing) setToday(dateKey());
    };
    check();
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, 30_000);
    return () => {
      document.removeEventListener("visibilitychange", check);
      clearInterval(timer);
    };
  }, [playing]);

  const idle = !playing && !extra && !sheet;
  useEffect(() => {
    if (!idle) return;
    let stopped = false;
    const check = async () => {
      if (!document.hidden && (await hasUpdate()) && !stopped) location.reload();
    };
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", check);
    };
  }, [idle]);

  useLayoutEffect(() => {
    const measure = () => {
      const box = panel.current!.getBoundingClientRect();
      const frame = root.current!.getBoundingClientRect();
      const top = header.current!.getBoundingClientRect().bottom - frame.top;
      const beside = matchMedia("(min-width: 860px)").matches;
      const next = beside
        ? { top: 24, right: 24, bottom: 24, left: Math.round(box.right - frame.left) }
        : { top: Math.round(top), right: 0, bottom: Math.round(frame.bottom - box.top), left: 0 };
      setInset((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    const observer = new ResizeObserver(measure);
    [panel.current!, header.current!, root.current!].forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  /** Saves a changed trip. Every kind earns passport stamps. */
  const update = useCallback((next: Journey, finished?: Visit) => {
    const isDaily = next.puzzle.key === today;
    if (!isDaily) setExtra(next);
    setProgress((old) => {
      let result = isDaily ? { ...old, journey: next } : old;
      if (finished) result = stampVisit(result, finished);
      return next.phase === "done" ? finishTrip(result, next, today) : result;
    });
  }, [today]);

  const clearFeedback = () => {
    setNotice(null);
    setLookAt(null);
    setSelected(null);
  };

  const begin = (next: Journey) => {
    clearFeedback();
    setReveal(null);
    update(next);
    if (!progress.seenIntro) setProgress((old) => ({ ...old, seenIntro: true }));
  };

  const onGuess = (id: string) => {
    if (!journey) return;
    const from = here(journey);
    const { journey: next, result } = guess(journey, id);
    clearFeedback();
    if (next !== journey) update(next);
    const [there, start] = [country(id).name, country(from).name];
    if (result.kind === "moved") {
      navigator.vibrate?.(12);
      input.current?.blur();
      const note = crossingNote(from, id);
      if (note) setNotice({ text: note, tone: "note" });
    } else if (result.kind === "returned") setNotice({ text: `Back in ${there}.`, tone: "note" });
    else if (result.kind === "here") setNotice({ text: `You're already in ${there}.`, tone: "note" });
    else if (result.kind === "overseas") setNotice({ text: overseasNote(from, id), tone: "note" });
    else {
      setLookAt(id);
      const cost = result.kind === "repeat" ? "You tried that one already." : `${plural(ticketsLeft(next), "ticket")} left.`;
      setNotice({ text: `${there} doesn't border ${start}. ${cost}`, tone: "bad" });
    }
  };

  const onPick = (picked: string) => {
    if (!journey || reveal || (journey.phase !== "flag" && journey.phase !== "capital")) return;
    const kind = journey.phase;
    const next = answer(journey, picked);
    const visit = next.visits[journey.visits.length - 1];
    const note = next.path.length > journey.path.length ? crossingNote(visit.id, here(next)) : undefined;
    setNotice(note ? { text: note, tone: "note" } : null);
    navigator.vibrate?.(picked === visit.id ? 12 : [20, 60, 20]);
    setReveal({ kind, id: visit.id, picked, path: journey.path, stamp: kind === "capital" ? { complete: !!(visit.flag && visit.capital), date: shortDate(today) } : null });
    update(next, kind === "capital" ? visit : undefined);
  };

  useEffect(() => {
    if (!reveal) return;
    const right = reveal.picked === reveal.id;
    const timer = setTimeout(() => setReveal(null), (right ? 850 : 2100) + (reveal.stamp ? 700 : 0));
    return () => clearTimeout(timer);
  }, [reveal]);

  const onTap = (id: string | null) => {
    if (journey?.phase !== "travel" || reveal) return;
    const next = id && country(here(journey)).borders.includes(id) ? id : null;
    setSelected(next);
    if (next) input.current?.focus();
  };

  const showResult = journey?.phase === "done" && !reveal;
  const travelling = journey?.phase === "travel" && !reveal;
  const hint = journey && travelling ? activeHint(journey) : undefined;
  const path = reveal?.path ?? journey?.path ?? [puzzle.from];
  const current = path[path.length - 1];

  const scene = useMemo<Scene>(() => {
    return {
      path,
      current,
      destination: puzzle.to,
      options: travelling ? country(current).borders.filter((id) => !path.includes(id)) : [],
      misses: journey?.misses.map((miss) => miss.split(">")[1]) ?? [],
      hinted: hint?.next,
      selected: selected ?? undefined,
      bestRoute: showResult && journey && (journey.outcome === "stranded" || crossings(journey) > journey.par) ? shortestRoute(puzzle.from, puzzle.to)! : undefined
    };
  }, [journey, reveal, puzzle.from, puzzle.to, travelling, hint?.next, selected, showResult, current]);

  const camera: Camera = !journey
    ? { kind: "trip" }
    : showResult
      ? { kind: "countries", ids: [...new Set([...journey.path, puzzle.to])] }
      : lookAt
        ? { kind: "countries", ids: [current, lookAt] }
        : { kind: "local" };

  const question = reveal ?? (journey && (journey.phase === "flag" || journey.phase === "capital") ? { kind: journey.phase, id: currentVisit(journey).id, picked: null } : null);
  const par = journey?.par ?? shortestRoute(puzzle.from, puzzle.to)!.length - 1;
  const left = journey ? ticketsLeft(journey) : TICKETS;
  const days = streak(progress.days, today);
  const stamped = Object.values(progress.stamps).filter(isStamped).length;
  const practise = () => begin(startJourney(practicePuzzle()));
  const openPast = dayIndex(today) > 0 ? () => setSheet("past") : null;

  return (
    <div className="app" ref={root}>
      <Globe ref={globe} scene={scene} camera={camera} inset={inset} onTap={onTap} onMoved={setMoved}
        label={`Globe centred on ${country(current).name}. Destination: ${country(puzzle.to).name}.`} />

      <header className="top" ref={header}>
        <div className="top-row">
          <span className="wordmark">Travle</span>
          <nav>
            <button className="icon-button" onClick={() => setSheet("help")} aria-label="How to play"><HelpIcon /></button>
            <button className="icon-button wide" onClick={() => setSheet("passport")} aria-label={`Passport, ${plural(stamped, "stamp")}`}><PassportIcon />{stamped}</button>
          </nav>
        </div>
        {playing && (
          <div className="trip-bar">
            <span className="trip-goal"><i className="pennant" aria-hidden="true" />{country(puzzle.to).name}</span>
            <span className="trip-count">{plural(path.length - 1, "crossing")}<small> best {par}</small></span>
            <span className="tickets" role="img" aria-label={`${plural(left, "ticket")} left`}>
              {Array.from({ length: TICKETS }, (_, i) => <TicketIcon key={i} used={i >= left} />)}
            </span>
          </div>
        )}
      </header>

      <div className="map-tools" style={{ bottom: inset.left ? 24 : inset.bottom + 12 }}>
        {moved && <button className="icon-button" onClick={() => globe.current?.recentre()} aria-label="Recentre map"><TargetIcon /></button>}
        <button className="icon-button zoom" onClick={() => globe.current?.zoom(1.6)} aria-label="Zoom in"><PlusIcon /></button>
        <button className="icon-button zoom" onClick={() => globe.current?.zoom(1 / 1.6)} aria-label="Zoom out"><MinusIcon /></button>
      </div>

      {reveal?.stamp && (
        <div className="stamping" style={inset}><Stamp id={reveal.id} date={reveal.stamp.date} complete={reveal.stamp.complete} /></div>
      )}

      <main className="panel" ref={panel}>
        {notice && !reveal && <p className={`notice ${notice.tone}`} role="status" key={notice.text}>{notice.text}</p>}

        {!journey && (
          <div className="home">
            <p className="kicker">{puzzle.number! > 0 ? `Trip #${puzzle.number}` : "Today's trip"}{days > 1 && <span>{days} day streak</span>}</p>
            <h1 className="route"><span>{country(puzzle.from).name}</span><span className="to"><i className="pennant" aria-hidden="true" />{country(puzzle.to).name}</span></h1>
            <p className="lead">{progress.seenIntro
              ? `It can be done in ${par} border crossings.`
              : `Travel by land, one border at a time. Name each country on the way, then its flag and capital. The best route takes ${par} crossings.`}</p>
            <div className="actions">
              <button className="button primary" onClick={() => begin(startJourney(puzzle))}>Set off</button>
              <button className="button" onClick={practise}>Practice trip</button>
            </div>
            {openPast && <button className="text-button" onClick={openPast}>Past trips</button>}
          </div>
        )}

        {question && <Quiz key={question.kind + question.id} kind={question.kind} id={question.id} picked={question.picked} arrived={question.id === puzzle.to} seed={puzzle.key} onPick={onPick} />}

        {travelling && journey && (
          <div className="travel">
            <div className="where">
              <img src={flagUrl(current)} alt="" />
              <div>
                <h1>You're in {country(current).name}</h1>
                <p className="lead">
                  {hint
                    ? hint.level === 1 ? `Try the glowing one. It starts with ${country(hint.next).name[0]}.` : `Head for ${country(hint.next).name}.`
                    : "Which country is next door?"}
                </p>
              </div>
            </div>
            <CountryInput key={journey.path.length} ref={input} autoFocus={finePointer()} placeholder={selected ? "Name this country" : "Name a neighbour"}
              onGuess={onGuess} onType={() => { setNotice(null); setLookAt(null); }}
              onUnknown={() => setNotice({ text: "No country by that name. Check the spelling?", tone: "note" })} />
            <div className="minor-actions">
              <button className="text-button" disabled={hint?.level === 2} onClick={() => { clearFeedback(); update(takeHint(journey)); }}>
                {hint ? "Tell me the name" : "Hint"} <small>−4</small>
              </button>
              <GiveUp onConfirm={() => { clearFeedback(); update(giveUp(journey)); }} />
            </div>
          </div>
        )}

        {showResult && journey && (
          <Result journey={journey} streak={extra ? 0 : days} date={shortDate(today)} onPractice={practise} onPast={openPast} onHome={extra ? () => { clearFeedback(); setExtra(null); } : null} />
        )}
      </main>

      {sheet === "passport" && <Passport progress={progress} today={today} onClose={() => setSheet(null)} />}
      {sheet === "past" && <PastTrips progress={progress} today={today} onClose={() => setSheet(null)} onPlay={(past) => { setSheet(null); begin(startJourney(past)); }} />}
      {sheet === "help" && <Help onClose={() => setSheet(null)} />}
    </div>
  );
}

function GiveUp({ onConfirm }: { onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  return asking
    ? <button className="text-button danger" autoFocus onClick={onConfirm} onBlur={() => setAsking(false)}>End trip here?</button>
    : <button className="text-button" onClick={() => setAsking(true)}>Give up</button>;
}
