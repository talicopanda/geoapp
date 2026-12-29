import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateRoutes, routeProblem, type Route } from "../scripts/schedule";
import schedule from "../src/data/schedule.json";
import world from "../src/data/world.json";
import { dateOfIndex } from "../src/game/daily";
import { mulberry32 } from "../src/game/random";
import { geoArea, geoDistance } from "d3-geo";
import { gridLines, readLand, type WorldTopology } from "../src/globe/land";
import { countries, country, matchesExactly, reachable, searchCountries } from "../src/game/countries";

describe("country data", () => {
  it("covers the 193 UN members, each with a capital and a flag", () => {
    expect(countries).toHaveLength(193);
    for (const c of countries) {
      expect(c.capital, c.name).toBeTruthy();
      expect(existsSync(new URL(`../public/flags/${c.id}.svg`, import.meta.url)), c.name).toBe(true);
    }
  });

  it("has borders that work in both directions", () => {
    for (const c of countries) for (const b of c.borders) expect(country(b).borders, `${c.name}-${b}`).toContain(c.id);
  });

  it("leaves out sea links and overseas borders", () => {
    expect(country("in").borders).not.toContain("lk");
    expect(country("es").borders).not.toContain("ma");
    expect(country("fr").borders).not.toContain("br");
  });

  it("can draw every country a journey can reach", () => {
    const drawn = new Set(world.objects.countries.geometries.map((g) => (g as { id?: string }).id));
    for (const c of reachable) expect(drawn.has(c.id), c.name).toBe(true);
  });
});

describe("simplified coastlines", () => {
  const land = readLand(world as unknown as WorldTopology);
  const points = (version: number) => land.reduce((n, piece) => n + piece.detail[version].coordinates.flat().length, 0);

  it("never turn a landmass inside out", () => {
    for (const { id, shape, detail } of land) for (const version of detail) {
      expect(Math.abs(geoArea(version) - geoArea(shape)), id).toBeLessThan(geoArea(shape) / 2 + 1e-9);
    }
  });

  it("keep points close enough to follow the globe's curve, as does the grid", () => {
    const longest = (lines: number[][][]) =>
      Math.max(...lines.flatMap((line) => line.slice(1).map((p, i) => (geoDistance(line[i] as [number, number], p as [number, number]) * 180) / Math.PI)));
    expect(longest(gridLines().coordinates)).toBeLessThan(3.01);
    for (const { id, detail } of land) for (const version of detail) expect(longest(version.coordinates), id).toBeLessThan(4);
  });

  it("are much lighter for wide views", () => {
    expect(points(0)).toBeLessThan(points(2) / 4);
    expect(points(1)).toBeLessThan(points(2) / 2);
  });
});

describe("schedule", () => {
  it("is made of whole weeks, with every route right for its weekday", () => {
    expect(schedule.length % 7).toBe(0);
    schedule.forEach((route, day) => expect(routeProblem(route as Route, day), `${dateOfIndex(day)} ${route}`).toBeNull());
  });

  it("explains what's wrong with a route", () => {
    expect(routeProblem(["no", "tr"], 0)).toBeNull();
    expect(routeProblem(["no", "tr"], 6)).toContain("a Sunday needs 6 or 7");
    expect(routeProblem(["fr", "es"], 0)).toContain("next door");
    expect(routeProblem(["fr", "jp"], 0)).toContain("Japan can't be reached");
    expect(routeProblem(["fr", "br"], 0)).toContain("no land route");
  });

  it("can be extended with new weeks that follow the same rules", () => {
    const added = generateRoutes(schedule as Route[], 14, mulberry32(1));
    expect(added).toHaveLength(14);
    added.forEach((route, i) => expect(routeProblem(route, schedule.length + i)).toBeNull());
  });
});

describe("search", () => {
  const top = (text: string) => searchCountries(text)[0]?.id;
  it.each([
    ["turkey", "tr"], ["cote d'ivoire", "ci"], ["uk", "gb"], ["USA", "us"], ["burma", "mm"], ["the gambia", "gm"],
    ["guinea", "gn"], ["niger", "ne"], ["congo", "cg"], ["czech republic", "cz"], ["sao tome", "st"], ["drc", "cd"]
  ])("finds %s", (text, id) => expect(top(text)).toBe(id));

  it("doesn't suggest countries by obscure names too early", () => {
    expect(searchCountries("po").map((c) => c.id)).toEqual(["pl", "pt"]);
    expect(top("deut")).toBe("de");
  });

  it("finds nothing for nonsense and ignores accents when matching exactly", () => {
    expect(searchCountries("zzz")).toEqual([]);
    expect(matchesExactly(country("tr"), "turkiye")).toBe(true);
  });
});
