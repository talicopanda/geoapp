import { countries, country, type Country } from "./countries";
import { hashSeed, mulberry32, shuffle } from "./random";

/** Flags people genuinely mix up. One lookalike makes the question about the flag, not the region. */
const LOOKALIKES = [
  ["ro", "td", "md", "ad"], ["id", "mc", "pl", "sg"], ["ie", "ci", "it", "hu"], ["nl", "lu", "py", "hr"],
  ["ru", "si", "sk", "rs"], ["no", "is", "dk", "fi", "se"], ["gn", "ml", "sn", "cm", "be"], ["au", "nz", "fj", "tv"],
  ["ye", "eg", "iq", "sy", "sd"], ["jo", "kw", "ae", "sd"], ["co", "ec", "ve"], ["hn", "sv", "ni", "gt", "ar"],
  ["lv", "at", "pe", "ca"], ["qa", "bh"], ["in", "ne"], ["tr", "tn"], ["bg", "ir", "tj", "mx"],
  ["gh", "et", "bo", "lt", "mm", "gy", "bj", "gw"], ["us", "lr", "my"], ["th", "cr", "kp"], ["de", "be", "ug"],
  ["bd", "jp", "pw"], ["ge", "gb", "dk"], ["so", "vn", "ma", "cn"], ["mr", "pk", "dz", "tm", "sa"], ["za", "vu", "mz"],
  ["bw", "ee", "gm"], ["ke", "mw", "ss", "ly"], ["cd", "na", "tz", "cg"], ["cz", "ph", "cu", "bs"]
];

/** Flags with the same design and nearly the same colours. Offering both would leave two right-looking answers. */
const INDISTINGUISHABLE = [["id", "mc"], ["ro", "td"]];

export function quizOptions(kind: "flag" | "capital" | "country", id: string, seed: string): Country[] {
  const answer = country(id);
  const random = mulberry32(hashSeed(`${seed}:${kind}:${id}`));
  const twins = kind === "flag" ? INDISTINGUISHABLE.filter((pair) => pair.includes(id)).flat() : [];
  const others = countries.filter((c) => c.id !== id && !twins.includes(c.id));
  const chosen: Country[] = [];
  const add = (pool: Country[], count: number) => {
    for (const c of shuffle(pool, random)) {
      if (count === 0 || chosen.length === 3) return;
      if (chosen.includes(c)) continue;
      chosen.push(c);
      count--;
    }
  };
  if (kind === "flag") {
    const similar = new Set(LOOKALIKES.filter((group) => group.includes(id)).flat());
    add(others.filter((c) => similar.has(c.id)), 1);
  }
  add(others.filter((c) => c.subregion === answer.subregion), 2);
  add(others.filter((c) => c.region === answer.region), 3);
  return shuffle([answer, ...chosen], random);
}
