import { useEffect, useMemo, useRef, useState } from "react";
import { country, flagUrl } from "./game/countries";
import {
  isRight, learned, loadDeck, missed, newRound, pool, QUIZ_LENGTH, recordBest, REGION_VIEWS, REGIONS, remember, rightCount, RUSH_SECONDS, saveDeck,
  sharingArea, viewOf, type GameId, type Mode, type Question, type Round
} from "./game/games";
import { Globe, type GlobeHandle } from "./globe/Globe";
import type { Camera, Scene } from "./globe/renderer";
import { GameLinks, TITLES } from "./ui/GameLinks";
import { CloseIcon } from "./ui/icons";
import { useInset, useViewport } from "./ui/layout";
import { MapTools } from "./ui/MapTools";
import { hasUpdate } from "./update";

const RUSH_TITLES = { flags: "Flag rush", capitals: "Capital rush", countries: null };
const EMPTY: Scene = { path: [], options: [], misses: [] };

/** One practice game, on its own page. The daily trip lives in App. */
export function Game({ game }: { game: GameId }) {
  const [deck, setDeck] = useState(() => loadDeck(game));
  const [round, setRound] = useState<Round | null>(null);
  /** The latest answer is on screen, and the next question is waiting. */
  const [held, setHeld] = useState(false);
  const [endsAt, setEndsAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [moved, setMoved] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const panel = useRef<HTMLElement>(null);
  const globe = useRef<GlobeHandle>(null);
  useViewport(root);
  const inset = useInset(root, header, panel);

  const playing = !!round && !round.over;
  const index = round ? round.picks.length - (held ? 1 : 0) : 0;
  const question = playing ? round.questions[index] : null;
  const pick = held ? round!.picks[index] : null;
  const right = !!question && pick === question.id;
  const rush = round?.mode === "rush";

  useEffect(() => saveDeck(game, deck), [deck]);
  useEffect(() => {
    if (round?.over) setDeck((old) => recordBest(old, round));
  }, [round]);

  useEffect(() => {
    if (playing) return;
    let stopped = false;
    const check = async () => {
      if (!document.hidden && (await hasUpdate()) && !stopped) location.reload();
    };
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", check);
    };
  }, [playing]);

  const start = (mode: Mode) => {
    setHeld(false);
    setRound(newRound(game, mode, deck));
    setEndsAt(mode === "rush" ? Date.now() + RUSH_SECONDS * 1000 : 0);
    setSecondsLeft(RUSH_SECONDS);
  };

  const choose = (id: string) => {
    if (!question || held) return;
    const correct = id === question.id;
    setRound({ ...round!, picks: [...round!.picks, id] });
    setHeld(true);
    setDeck((old) => remember(old, question.id, correct));
    navigator.vibrate?.(correct ? 12 : [20, 60, 20]);
  };

  const next = () => {
    setHeld(false);
    setRound((old) => old && { ...old, over: old.over || old.picks.length === old.questions.length });
  };

  useEffect(() => {
    if (!held || !playing) return;
    // A miss in the quiz waits for the player, so there's time to take it in.
    const delay = rush ? (right ? 160 : 1000) : right ? (game === "countries" ? 900 : 1300) : null;
    if (delay === null) return;
    const timer = setTimeout(next, delay);
    return () => clearTimeout(timer);
  }, [held, index, playing]);

  useEffect(() => {
    if (!rush || !playing) return;
    const timer = setInterval(() => {
      const left = Math.ceil((endsAt - Date.now()) / 1000);
      setSecondsLeft(Math.max(0, left));
      if (left <= 0) setRound((old) => old && { ...old, over: true });
    }, 200);
    return () => clearInterval(timer);
  }, [endsAt, rush, playing]);

  // Flags load on demand, so fetch the next ones while this question is on screen.
  useEffect(() => {
    if (game !== "flags" || !question) return;
    for (const { id, options } of round!.questions.slice(index + 1, index + 3)) {
      for (const flag of [id, ...options]) new Image().src = flagUrl(flag);
    }
  }, [question]);

  const known = useMemo(() => learned(deck, game, deck.region), [deck]);
  const { scene, camera } = useMemo((): { scene: Scene; camera: Camera } => {
    if (!round) return { scene: { ...EMPTY, known }, camera: { kind: "view", ...REGION_VIEWS[deck.region] } };
    if (!question) {
      const ids = missed(round);
      return { scene: { ...EMPTY, misses: ids }, camera: ids.length ? { kind: "countries", ids } : { kind: "view", ...REGION_VIEWS[round.region] } };
    }
    if (rush) return { scene: EMPTY, camera: { kind: "stay" } };
    if (held) {
      const misses = pick && !right && game === "countries" ? [pick] : [];
      const stay = right && game === "countries";
      return { scene: { ...EMPTY, found: question.id, misses }, camera: stay ? { kind: "stay" } : { kind: "countries", ids: [question.id, ...misses] } };
    }
    if (game !== "countries") return { scene: EMPTY, camera: { kind: "stay" } };
    const spot = question.ask === "place" ? { focus: question.id } : { targets: sharingArea(question.id) };
    return { scene: { ...EMPTY, ...spot }, camera: { kind: "view", ...viewOf(question.id) } };
  }, [round, question, held, known, deck.region]);

  // A finger can cover two countries at once, so either counts.
  const onTap = (ids: string[]) => {
    if (question?.answer !== "place" || !ids.length) return;
    choose(ids.includes(question.id) ? question.id : ids[0]);
  };

  const title = rush ? RUSH_TITLES[game]! : TITLES[game];
  return (
    <div className="app" ref={root}>
      <Globe ref={globe} scene={scene} camera={camera} inset={inset} label="Globe" onTap={onTap} onMoved={setMoved} />

      <header className="top" ref={header}>
        <div className="top-row">
          {playing
            ? <span className="wordmark">{title}</span>
            : <a className="wordmark" href={import.meta.env.BASE_URL}>Travle</a>}
          {playing && <nav><button className="icon-button" onClick={() => setRound(null)} aria-label="Leave this round"><CloseIcon /></button></nav>}
        </div>
        {playing && (
          <div className="trip-bar">
            {rush ? (
              <>
                <span className={secondsLeft <= 10 ? "clock low" : "clock"} role="timer">{secondsLeft} s</span>
                <span className="clock-bar"><i style={{ width: `${(secondsLeft / RUSH_SECONDS) * 100}%` }} /></span>
                <span className="trip-count">{rightCount(round)} right</span>
              </>
            ) : (
              <span className="dots" role="img" aria-label={`Question ${index + 1} of ${round.questions.length}, ${rightCount(round)} right`}>
                {round.questions.map((_, i) => <i key={i} className={i < round.picks.length ? (isRight(round, i) ? "right" : "wrong") : i === index ? "now" : ""} />)}
              </span>
            )}
          </div>
        )}
      </header>

      <MapTools globe={globe} inset={inset} moved={moved} />

      <main className="panel" ref={panel}>
        {!round && (
          <div className="home">
            <h1 className="game-title">{TITLES[game]}</h1>
            <p className="lead">{known.length} of {pool(game, deck.region).length} learned. Get one right twice in a row to learn it.</p>
            <div className="chips" role="group" aria-label="Where to practise">
              {REGIONS.map((region) => (
                <button key={region} aria-pressed={region === deck.region} onClick={() => setDeck({ ...deck, region })}>{region}</button>
              ))}
            </div>
            <div className="actions">
              <Play primary label={RUSH_TITLES[game] ? "Quiz" : "Start"} about={`${QUIZ_LENGTH} questions`} best={deck.best[`quiz:${deck.region}`]} onClick={() => start("quiz")} />
              {RUSH_TITLES[game] && <Play label={RUSH_TITLES[game]} about={`${RUSH_SECONDS} seconds`} best={deck.best[`rush:${deck.region}`]} onClick={() => start("rush")} />}
            </div>
            <GameLinks except={game} />
          </div>
        )}

        {question && <Ask key={index} question={question} pick={pick} rush={rush} onPick={choose} onNext={next} />}

        {round?.over && <Results round={round} title={title} onAgain={() => start(round.mode)} onDone={() => setRound(null)} />}
      </main>
    </div>
  );
}

type PlayProps = { label: string; about: string; best?: number; primary?: boolean; onClick: () => void };

function Play({ label, about, best, primary, onClick }: PlayProps) {
  return (
    <button className={primary ? "button play primary" : "button play"} onClick={onClick}>
      {label}<small>{best === undefined ? about : `${about}, best ${best}`}</small>
    </button>
  );
}

function heading({ id, ask, answer }: Question): [title: string, prompt: string] {
  const { name, capital } = country(id);
  if (ask === "flag") return ["Whose flag is this?", "Pick the country."];
  if (ask === "capital") return [capital, "Which country is it the capital of?"];
  if (ask === "place") return ["Which country is this?", "It's the red one."];
  if (answer === "flag") return [name, "Which flag is flying?"];
  if (answer === "capital") return [name, "What's the capital?"];
  return [`Find ${name}`, "Tap it on the map."];
}

function feedback({ id, ask, answer }: Question, pick: string): string {
  if (pick === id) return "That's it.";
  const { name } = country(id);
  if (answer === "place") return `${pick ? `That's ${country(pick).name}. ` : ""}${name} is the green one.`;
  if (answer === "flag") return `That one's ${country(pick).name}.`;
  if (answer === "capital") return `${country(pick).capital} is the capital of ${country(pick).name}.`;
  return ask === "capital" ? `It's the capital of ${name}.` : `This is ${name}.`;
}

type AskProps = { question: Question; pick: string | null; rush: boolean; onPick: (id: string) => void; onNext: () => void };

function Ask({ question, pick, rush, onPick, onNext }: AskProps) {
  const { id, ask, answer, options } = question;
  const [title, prompt] = heading(question);
  const answered = pick !== null;
  return (
    <div className={rush ? "quiz rush" : "quiz"}>
      {ask === "flag" && <img className="big-flag" src={flagUrl(id)} alt="The flag to name" />}
      <h1>{title}</h1>
      {!rush && <p className="lead" aria-live="polite">{answered ? feedback(question, pick) : prompt}</p>}
      {options.length > 0 && (
        <div className={answer === "flag" ? "options flag" : "options"}>
          {options.map((option, i) => {
            const state = !answered ? "" : option === id ? "right" : option === pick ? "wrong" : "faded";
            return (
              <button key={option} className={`option ${state}`} disabled={answered} onClick={() => onPick(option)} aria-label={answer === "flag" ? `Flag ${i + 1}` : undefined}>
                {answer === "flag" ? <img src={flagUrl(option)} alt="" /> : answer === "capital" ? country(option).capital : country(option).name}
              </button>
            );
          })}
        </div>
      )}
      {answered && pick !== id && !rush && <button className="button primary next" autoFocus onClick={onNext}>Next</button>}
      {answer === "place" && !answered && <button className="text-button" onClick={() => onPick("")}>Show me</button>}
    </div>
  );
}

function Results({ round, title, onAgain, onDone }: { round: Round; title: string; onAgain: () => void; onDone: () => void }) {
  const count = rightCount(round);
  const { toBeat, mode, picks } = round;
  const best = Math.max(count, toBeat ?? 0);
  const toLearn = missed(round);
  const headline = mode === "rush" ? title : count === QUIZ_LENGTH ? "Perfect" : count >= 7 ? "Nice work" : "Good practice";
  return (
    <div className="result">
      <div className="score-row">
        <div>
          <h1>{headline}</h1>
          <p className="lead">{best === 0 ? "Have another go." : count > (toBeat ?? 0) ? "That's your best so far." : `Your best is ${best}.`}</p>
        </div>
        <p className="score" aria-label={`${count} right out of ${mode === "rush" ? picks.length : QUIZ_LENGTH}`}>{count}<small>{mode === "rush" ? " right" : `/${QUIZ_LENGTH}`}</small></p>
      </div>
      <div className="actions">
        <button className="button primary" onClick={onAgain}>Play again</button>
        <button className="button" onClick={onDone}>Done</button>
      </div>
      {toLearn.length > 0 && (
        <section>
          <h2>Worth remembering</h2>
          <ul className="learn">
            {toLearn.map((id) => (
              <li key={id}>
                <img src={flagUrl(id)} alt={`Flag of ${country(id).name}`} />
                <span><b>{country(id).name}</b>{country(id).capital}</span>
              </li>
            ))}
          </ul>
          <p className="quiet">These will come up more often.</p>
        </section>
      )}
    </div>
  );
}
