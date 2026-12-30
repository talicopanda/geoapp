import { geoDistance } from "d3-geo";
import { afterEach, describe, expect, it, vi } from "vitest";
import { country, countries } from "../src/game/countries";
import { emptyDeck, learned, loadDeck, missed, newRound, pool, recordBest, remember, rightCount, saveDeck, sharingArea, viewOf, type Deck, type Round } from "../src/game/games";
import { quizOptions } from "../src/game/quiz";
import { mulberry32 } from "../src/game/random";

const play = (round: Round, right: number): Round => ({ ...round, over: true, picks: round.questions.map((q, i) => (i < right ? q.id : "xx")) });

describe("a quiz", () => {
  it("asks ten different countries, half in each direction", () => {
    for (const game of ["flags", "capitals", "countries"] as const) {
      const { questions } = newRound(game, "quiz", emptyDeck, mulberry32(1));
      expect(new Set(questions.map((q) => q.id)).size).toBe(10);
      expect(questions.filter((q) => q.ask === "country")).toHaveLength(5);
      for (const q of questions.filter((q) => q.answer !== "place")) {
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.id);
      }
    }
  });

  it("stays in the chosen region", () => {
    const { questions } = newRound("flags", "quiz", { ...emptyDeck, region: "Oceania" }, mulberry32(2));
    for (const q of questions) expect(country(q.id).region).toBe("Oceania");
  });

  it("never asks for a capital that contains the country's name", () => {
    const names = pool("capitals", "World").map((c) => c.name);
    expect(names).not.toContain("Mexico");
    expect(names).toContain("Brazil");
  });
});

describe("a rush", () => {
  it("always asks for the flag, and never the same country twice running", () => {
    const { questions } = newRound("flags", "rush", { ...emptyDeck, region: "Oceania" }, mulberry32(3));
    expect(questions.every((q) => q.answer === "flag")).toBe(true);
    questions.slice(1).forEach((q, i) => expect(q.id).not.toBe(questions[i].id));
  });
});

describe("remembering answers", () => {
  it("learns a country after two right in a row, and forgets it after a miss", () => {
    let deck = remember(emptyDeck, "pe", true);
    expect(learned(deck, "flags", "World")).toEqual([]);
    deck = remember(deck, "pe", true);
    expect(learned(deck, "flags", "World")).toEqual(["pe"]);
    expect(learned(deck, "flags", "Europe")).toEqual([]);
    expect(learned(remember(deck, "pe", false), "flags", "World")).toEqual([]);
  });

  it("brings misses back far more often than countries already learned", () => {
    const [missing, knowing] = [["pe", "td", "no"], ["fr", "jp", "br"]];
    const runs = Object.fromEntries([...missing.map((id) => [id, 0]), ...knowing.map((id) => [id, 5])]);
    const deck: Deck = { ...emptyDeck, runs };
    const random = mulberry32(4);
    const asked = Array.from({ length: 300 }, () => newRound("flags", "quiz", deck, random).questions.map((q) => q.id)).flat();
    const count = (ids: string[]) => asked.filter((id) => ids.includes(id)).length;
    expect(count(missing)).toBeGreaterThan(count(knowing) * 5);
  });

  it("keeps the best score for each mode and region", () => {
    const round = newRound("flags", "quiz", emptyDeck, mulberry32(5));
    const deck = recordBest(emptyDeck, play(round, 7));
    expect(rightCount(play(round, 7))).toBe(7);
    expect(missed(play(round, 7))).toHaveLength(3);
    expect(recordBest(deck, play(round, 4)).best).toEqual({ "quiz:World": 7 });
    expect(recordBest(deck, { ...play(round, 9), region: "Asia" }).best).toEqual({ "quiz:World": 7, "quiz:Asia": 9 });
  });

  it("survives corrupt storage", () => expect(loadDeck("flags", { getItem: () => "{oops" })).toEqual(emptyDeck));
});

describe("saved practice", () => {
  const load = (saved: unknown) => loadDeck("flags", { getItem: () => JSON.stringify(saved) });
  const good: Deck = { region: "Asia", runs: { pe: 0, td: 3 }, best: { "quiz:World": 7, "rush:Asia": 0 } };

  afterEach(() => vi.unstubAllGlobals());

  it("starts empty, and still plays, when the browser blocks storage", () => {
    // Stubbed first so it's put back afterwards. Then reading it throws, as it does in a browser.
    vi.stubGlobal("localStorage", undefined);
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => { throw new Error("SecurityError"); } });
    expect(loadDeck("flags")).toEqual(emptyDeck);
    expect(() => saveDeck("flags", emptyDeck)).not.toThrow();
  });

  it("keeps what a player really saves exactly", () => {
    let saved = "";
    const round = newRound("flags", "rush", good, mulberry32(6));
    const deck = recordBest(remember(remember(good, "pe", true), "td", false), play(round, 12));
    saveDeck("flags", deck, { setItem: (_, value) => { saved = value; } });
    expect(JSON.stringify(loadDeck("flags", { getItem: () => saved }))).toBe(JSON.stringify(deck));
  });

  it("resets only the part that's damaged", () => {
    for (const region of ["Atlantis", "toString", "__proto__", null, 3, ["Asia"]]) expect(load({ ...good, region })).toEqual({ ...good, region: "World" });
    for (const bad of [null, [], "x", 3]) {
      expect(load({ ...good, runs: bad })).toEqual({ ...good, runs: {} });
      expect(load({ ...good, best: bad })).toEqual({ ...good, best: {} });
      expect(load(bad)).toEqual(emptyDeck);
    }
    expect(load({ ...good, runs: { ...good.runs, fr: -1, no: 1.5, jp: "2", br: null } })).toEqual(good);
    expect(load({ ...good, best: { ...good.best, "quiz:Asia": null, "quiz:Europe": -3 } })).toEqual(good);
  });
});

describe("finding countries on the map", () => {
  it("shows an area that holds the country, and offers it as a target", () => {
    for (const { id, name, at } of pool("countries", "World")) {
      const view = viewOf(id);
      expect((geoDistance(at, view.at) * 180) / Math.PI, name).toBeLessThan(view.reach);
      expect(sharingArea(id), name).toContain(id);
    }
  });
});

describe("flags that look the same", () => {
  it("are never offered together, in games or in trips", () => {
    for (const [a, b] of [["id", "mc"], ["ro", "td"]]) {
      for (let seed = 0; seed < 200; seed++) {
        expect(quizOptions("flag", a, String(seed)).map((c) => c.id)).not.toContain(b);
        expect(quizOptions("flag", b, String(seed)).map((c) => c.id)).not.toContain(a);
      }
    }
    expect(countries).toHaveLength(193);
  });
});
