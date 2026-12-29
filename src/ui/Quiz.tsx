import { country, flagUrl } from "../game/countries";
import { quizOptions } from "../game/quiz";

type Props = { kind: "flag" | "capital"; id: string; seed: string; picked: string | null; arrived: boolean; onPick: (id: string) => void };

export function Quiz({ kind, id, seed, picked, arrived, onPick }: Props) {
  const { name } = country(id);
  const options = quizOptions(kind, id, seed);
  const right = picked === id;
  return (
    <div className="quiz">
      <h1>{kind === "flag" ? <>{arrived ? "You made it to" : "Welcome to"} {name}</> : <>{name}</>}</h1>
      <p className="lead" aria-live="polite">
        {!picked && (kind === "flag" ? "Which flag is flying?" : "What's the capital?")}
        {picked && right && "That's it."}
        {picked && !right && (kind === "flag" ? `That one's ${country(picked).name}.` : `${country(picked).capital} is the capital of ${country(picked).name}.`)}
      </p>
      <div className={`options ${kind}`}>
        {options.map((option, i) => {
          const state = !picked ? "" : option.id === id ? "right" : option.id === picked ? "wrong" : "faded";
          return (
            <button key={option.id} className={`option ${state}`} disabled={!!picked} onClick={() => onPick(option.id)}
              aria-label={kind === "flag" ? `Flag ${i + 1}` : undefined}>
              {kind === "flag" ? <img src={flagUrl(option.id)} alt="" /> : option.capital}
            </button>
          );
        })}
      </div>
    </div>
  );
}
