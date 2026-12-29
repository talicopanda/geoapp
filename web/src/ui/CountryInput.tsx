import { useId, useState, type FormEvent, type KeyboardEvent, type Ref } from "react";
import { matchesExactly, searchCountries, type Country } from "../game/countries";
import { ArrowIcon } from "./icons";

type Props = { ref?: Ref<HTMLInputElement>; placeholder: string; autoFocus: boolean; onGuess: (id: string) => void; onUnknown: () => void; onType: () => void };

export function CountryInput({ ref, placeholder, autoFocus, onGuess, onUnknown, onType }: Props) {
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const matches = searchCountries(text);

  const choose = (c: Country) => {
    setText("");
    setActive(0);
    onGuess(c.id);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    const exact = matches.find((c) => matchesExactly(c, text));
    const choice = active > 0 ? matches[active] : (exact ?? matches[0]);
    if (choice) choose(choice);
    else onUnknown();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!matches.length || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    setActive((active + step + matches.length) % matches.length);
  };

  return (
    <form className="country-input" onSubmit={submit}>
      <ul id={listId} role="listbox" aria-label="Matching countries" className="matches" hidden={!matches.length}>
        {matches.map((c, i) => (
          <li key={c.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
            onPointerDown={(event) => event.preventDefault()} onClick={() => choose(c)}>
            {c.name}
          </li>
        ))}
      </ul>
      <div className="input-row">
        <input ref={ref} value={text} placeholder={placeholder} autoFocus={autoFocus}
          onChange={(event) => { setText(event.target.value); setActive(0); onType(); }} onKeyDown={onKeyDown}
          role="combobox" aria-label="Name a neighbouring country" aria-expanded={matches.length > 0} aria-controls={listId}
          aria-activedescendant={matches.length ? `${listId}-${active}` : undefined} aria-autocomplete="list"
          autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="go" />
        <button className="go" aria-label="Go" disabled={!text.trim()}><ArrowIcon /></button>
      </div>
    </form>
  );
}
