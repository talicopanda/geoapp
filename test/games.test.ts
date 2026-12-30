import { geoDistance } from "d3-geo";
import { describe, expect, it } from "vitest";
import { country, countries } from "../src/game/countries";
import { emptyDeck, learned, loadDeck, missed, newRound, pool, recordBest, remember, rightCount, sharingArea, viewOf, type Deck, type Round } from "../src/game/games";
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
