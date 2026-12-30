import { GAMES, type GameId } from "../game/games";

export const TITLES: Record<GameId, string> = { flags: "Flags", capitals: "Capitals", countries: "Countries" };

export function GameLinks({ except }: { except?: GameId }) {
  return (
    <nav className="game-links" aria-label="Games">
      {GAMES.filter((game) => game !== except).map((game) => (
        <a key={game} href={`${import.meta.env.BASE_URL}${game}/`}>{TITLES[game]}</a>
      ))}
      {except && <a href={import.meta.env.BASE_URL}>Daily trip</a>}
    </nav>
  );
}
