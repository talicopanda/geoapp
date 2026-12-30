import "@fontsource-variable/gabarito";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Game } from "./Game";
import { GAMES } from "./game/games";
import { loadWorld } from "./globe/renderer";
import "./styles.css";

void loadWorld().catch(() => {});

/** Each page's HTML says which game it is. */
const game = GAMES.find((id) => id === document.documentElement.dataset.game);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {game ? <Game game={game} /> : <App />}
  </StrictMode>
);
