import { afterEach, describe, expect, it, vi } from "vitest";
import schedule from "../src/data/schedule.json";
import { dailyPuzzle, dateKey, dateOfIndex, practicePuzzle } from "../src/game/daily";
import { activeHint, answer, crossings, giveUp, guess, rank, score, shareText, startJourney, takeHint, ticketsLeft, TICKETS, type Journey } from "../src/game/journey";
import { bestScore, emptyProgress, finishTrip, isStamped, loadProgress, saveProgress, stampVisit, streak } from "../src/game/progress";
import { quizOptions } from "../src/game/quiz";
import { reachable } from "../src/game/countries";

const puzzle = { key: "2026-12-28", number: 1, from: "pt", to: "it" };
const go = (j: Journey, id: string) => guess(j, id).journey;
const quiz = (j: Journey, id: string, flag = true, capital = true) => answer(answer(j, flag ? id : "xx"), capital ? id : "xx");
const enter = (j: Journey, id: string, flag = true, capital = true) => quiz(go(j, id), id, flag, capital);

describe("journey", () => {
  it("scores a perfect trip 100", () => {
    let j = startJourney(puzzle);
    expect(j.par).toBe(3);
    for (const id of ["es", "fr"]) j = enter(j, id);
    j = quiz(j, "it");
    expect(j.outcome).toBe("arrived");
    expect(score(j).total).toBe(100);
    expect(rank(j)).toBe("Flawless");
  });

  it("asks for the flag, then the capital, before moving on", () => {
    let j = go(startJourney(puzzle), "es");
    expect(j.phase).toBe("flag");
    expect(() => guess(j, "fr")).toThrow();
    j = answer(j, "fr");
    expect(j.phase).toBe("capital");
    j = answer(j, "es");
    expect(j.phase).toBe("travel");
    expect(j.visits).toEqual([{ id: "es", flag: false, capital: true }]);
  });

  it("crosses the last border for you, then asks about the destination", () => {
    const j = enter(enter(startJourney(puzzle), "es"), "fr");
    expect(j).toMatchObject({ path: ["pt", "es", "fr", "it"], phase: "flag", outcome: null });
    expect(j.visits.at(-1)).toEqual({ id: "it", flag: null, capital: null });
    expect(quiz(j, "it").outcome).toBe("arrived");
  });

  it("lets you backtrack without a second quiz, at the cost of a crossing", () => {
    const j = enter(startJourney(puzzle), "es");
    const back = guess(j, "pt");
    expect(back.result.kind).toBe("returned");
    expect(back.journey.phase).toBe("travel");
    expect(crossings(back.journey)).toBe(2);
    expect(back.journey.visits).toHaveLength(1);
  });

  it("takes a ticket for a wrong border once, and strands you at zero", () => {
    let j = startJourney(puzzle);
    j = go(j, "de");
    expect(guess(j, "de").result.kind).toBe("repeat");
    expect(ticketsLeft(go(j, "de"))).toBe(TICKETS - 1);
    for (const id of ["pl", "cn", "br", "us"]) j = go(j, id);
    expect(j.outcome).toBe("stranded");
    expect(score(j).total).toBe(0);
  });

  it("explains overseas borders without taking a ticket", () => {
    const { journey, result } = guess(enter(startJourney(puzzle), "es"), "ma");
    expect(result.kind).toBe("overseas");
    expect(ticketsLeft(journey)).toBe(TICKETS);
  });

  it("gives a pointer, then a name, and clears the hint once you move", () => {
    let j = takeHint(startJourney(puzzle));
    expect(activeHint(j)).toMatchObject({ next: "es", level: 1 });
    j = takeHint(takeHint(j));
    expect(activeHint(j)?.level).toBe(2);
    j = enter(j, "es");
    expect(activeHint(j)).toBeUndefined();
    expect(score(j).penalty).toBe(8);
  });

  it("never rewards giving up over arriving", () => {
    const partial = enter(startJourney(puzzle), "es");
    const quit = score(giveUp(partial)).total;
    const arrived = quiz(enter(partial, "fr", false, false), "it", false, false);
    expect(quit).toBeLessThan(score(arrived).total);
  });

  it("shares a result without naming the route", () => {
    let j = startJourney(puzzle);
    j = quiz(enter(enter(j, "es"), "fr", false), "it", false, false);
    const text = shareText(j, "https://example.com");
    expect(text).toContain("🟩🟨🟥");
    expect(text).not.toMatch(/Spain|France/);
    expect(text).toContain("https://example.com?1");
  });
});

describe("daily", () => {
  it("starts at #1 on launch day and keeps going past the schedule's end", () => {
    expect(dailyPuzzle("2026-12-28").number).toBe(1);
    const looped = dateOfIndex(schedule.length);
    expect(dailyPuzzle(looped)).toMatchObject({ from: dailyPuzzle("2026-12-28").from, number: schedule.length + 1 });
    expect(dailyPuzzle("2026-12-01").from).toBeTruthy();
  });

  it("uses the local calendar date", () => {
    const now = new Date("2026-12-29T03:00:00Z");
    expect(dateKey(now, "America/Denver")).toBe("2026-12-28");
    expect(dateKey(now, "Asia/Tokyo")).toBe("2026-12-29");
  });

  it("makes practice trips that don't count as a day", () => expect(practicePuzzle().number).toBeNull());
});

describe("quiz", () => {
  it("offers four different answers, one right, the same every time", () => {
    for (const c of reachable) for (const kind of ["flag", "capital"] as const) {
      const options = quizOptions(kind, c.id, "seed").map((o) => o.id);
      expect(new Set(options).size).toBe(4);
      expect(options).toContain(c.id);
      expect(quizOptions(kind, c.id, "seed").map((o) => o.id)).toEqual(options);
    }
  });
});

describe("progress", () => {
  it("keeps a streak alive until today is missed", () => {
    const done = { total: 80, arrived: true };
    expect(streak({ "2026-12-27": done, "2026-12-26": done }, "2026-12-28")).toBe(2);
    expect(streak({ "2026-12-28": done, "2026-12-27": done }, "2026-12-28")).toBe(2);
    expect(streak({ "2026-12-26": done }, "2026-12-28")).toBe(0);
  });

  it("completes a stamp across visits and ignores practice days", () => {
    let p = stampVisit(emptyProgress, { id: "es", flag: true, capital: false });
    expect(isStamped(p.stamps.es)).toBe(false);
    p = stampVisit(p, { id: "es", flag: false, capital: true });
    expect(isStamped(p.stamps.es)).toBe(true);
    const practice = giveUp(startJourney({ ...puzzle, number: null }));
    expect(finishTrip(p, practice, puzzle.key)).toEqual(p);
  });

  it("keeps past trips out of the streak and average, remembering the best score", () => {
    const later = "2026-12-30";
    const good = quiz(enter(enter(startJourney(puzzle), "es"), "fr"), "it");
    const poor = giveUp(startJourney(puzzle));
    let p = finishTrip(emptyProgress, poor, later);
    expect(p.late[puzzle.key]).toEqual({ total: 0, arrived: false });
    p = finishTrip(finishTrip(p, good, later), poor, later);
    expect(bestScore(p, puzzle.key)).toBe(100);
    expect(p.days).toEqual({});
    expect(streak(p.days, "2026-12-29")).toBe(0);
  });

  it("never lets a replay change the result from the day itself", () => {
    const onTheDay = finishTrip(emptyProgress, giveUp(startJourney(puzzle)), puzzle.key);
    const good = quiz(enter(enter(startJourney(puzzle), "es"), "fr"), "it");
    expect(finishTrip(onTheDay, good, puzzle.key)).toEqual(onTheDay);
    const replayed = finishTrip(onTheDay, good, "2026-12-29");
    expect(replayed.days).toEqual(onTheDay.days);
    expect(bestScore(replayed, puzzle.key)).toBe(100);
    expect(bestScore(replayed, "2027-01-01")).toBeNull();
  });

  it("loads progress saved before past trips existed", () => {
    const saved = { journey: null, days: { "2026-12-28": { total: 90, arrived: true } }, stamps: {}, seenIntro: true };
    expect(loadProgress({ getItem: () => JSON.stringify(saved) })).toEqual({ ...saved, late: {} });
  });

  it("survives corrupt storage", () => expect(loadProgress({ getItem: () => "{oops" })).toEqual(emptyProgress));
});

describe("saved progress", () => {
  const load = (saved: unknown) => loadProgress({ getItem: () => JSON.stringify(saved) });
  const finished = { total: 90, arrived: true };
  const stamp = { flag: true, capital: false, visits: 2 };
  const good = { journey: startJourney(puzzle), days: { "2026-12-28": finished }, late: { "2026-12-27": finished }, stamps: { es: stamp }, seenIntro: true };

  afterEach(() => vi.unstubAllGlobals());

  it("starts empty, and still plays, when the browser blocks storage", () => {
    // Stubbed first so it's put back afterwards. Then reading it throws, as it does in a browser.
    vi.stubGlobal("localStorage", undefined);
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => { throw new Error("SecurityError"); } });
    expect(loadProgress()).toEqual(emptyProgress);
    expect(() => saveProgress(emptyProgress)).not.toThrow();
  });

  it("keeps a trip exactly at every step", () => {
    const steps = [startJourney(puzzle)];
    const step = (next: (j: Journey) => Journey) => steps.push(next(steps.at(-1)!));
    step((j) => go(j, "de"));
    step(takeHint);
    step(takeHint);
    step((j) => go(j, "es"));
    step((j) => answer(j, "es"));
    step((j) => answer(j, "fr"));
    step((j) => go(j, "pt"));
    step((j) => go(j, "es"));
    step((j) => enter(j, "fr"));
    step((j) => answer(j, "it"));
    step((j) => answer(j, "it"));
    expect(steps.at(-1)!.outcome).toBe("arrived");
    for (const journey of [...steps, ...steps.slice(0, -1).map(giveUp)]) {
      const saved = { ...good, journey };
      expect(JSON.stringify(load(saved))).toBe(JSON.stringify(saved));
    }
  });

  it("keeps a new trip for every route in the schedule", () => {
    for (let day = 0; day < schedule.length; day++) {
      const journey = startJourney(dailyPuzzle(dateOfIndex(day)));
      expect(load({ ...good, journey }).journey).toEqual(journey);
    }
  });

  it("resets only the part that's damaged", () => {
    for (const bad of [null, [], "x", 3]) {
      expect(load({ ...good, days: bad })).toEqual({ ...good, days: {} });
      expect(load({ ...good, late: bad })).toEqual({ ...good, late: {} });
      expect(load({ ...good, stamps: bad })).toEqual({ ...good, stamps: {} });
      expect(load({ ...good, journey: bad })).toEqual({ ...good, journey: null });
      expect(load(bad)).toEqual(emptyProgress);
    }
    const days = { ...good.days, "2026-12-26": null, "2026-12-25": { total: "90", arrived: true } };
    expect(load({ ...good, days })).toEqual(good);
    expect(load({ ...good, stamps: { es: stamp, fr: null, atlantis: stamp, toString: stamp } })).toEqual(good);
  });

  it("drops a trip that couldn't be played on", () => {
    const trip = good.journey;
    const asking = go(trip, "es");
    const broken: unknown[] = [
      { ...trip, puzzle: null },
      { ...trip, puzzle: { ...puzzle, to: "atlantis" } },
      { ...trip, puzzle: { ...puzzle, to: "au" } },
      { ...trip, par: null },
      { ...trip, path: [] },
      { ...trip, path: ["pt", "atlantis"] },
      { ...trip, path: ["pt", "br"] },
      { ...trip, path: ["pt", "it"] },
      { ...trip, misses: [null] },
      { ...trip, misses: ["pt>atlantis"] },
      { ...trip, hints: [{ from: "pt", next: "atlantis", level: 1 }] },
      { ...trip, visits: [null] },
      { ...trip, phase: "constructor" },
      { ...trip, phase: "done" },
      { ...trip, phase: "done", outcome: "arrived" },
      { ...asking, visits: [] }
    ];
    for (const journey of broken) expect(load({ ...good, journey }), JSON.stringify(journey)).toEqual({ ...good, journey: null });
  });
});
