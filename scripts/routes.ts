/**
 * Views and changes the daily routes in src/data/schedule.json. See docs/routes.md.
 *
 *   npm run routes                              the next 14 days
 *   npm run routes -- 2027-01-05                one day
 *   npm run routes -- 2027-01-05 Portugal Italy change a day
 *   npm run routes -- add 4                     add four generated weeks to the end
 */
import { readFileSync, writeFileSync } from "node:fs";
import { country, crossingsBetween, matchesExactly, searchCountries, shortestRoute } from "../src/game/countries";
import { dateKey, dateOfIndex, dayIndex } from "../src/game/daily";
import { mulberry32 } from "../src/game/random";
import { generateRoutes, routeProblem, type Route } from "./schedule";

const FILE = new URL("../src/data/schedule.json", import.meta.url);
const schedule = JSON.parse(readFileSync(FILE, "utf8")) as Route[];
const args = process.argv.slice(2);
const force = args.includes("--force");
const [first, ...rest] = args.filter((arg) => arg !== "--force");
const isDate = (text = "") => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text));

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}
const save = () => writeFileSync(FILE, `[\n${schedule.map((route) => JSON.stringify(route)).join(",\n")}\n]\n`);

function describe(day: number): string {
  const route = schedule[day % schedule.length];
  const names = shortestRoute(...route)!.map((id) => country(id).name);
  const weekday = new Date(dateOfIndex(day)).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  return `${dateOfIndex(day)} ${weekday}  #${day + 1}  ${crossingsBetween(...route)} crossings  ${names.join(" → ")}`;
}

function findCountry(text: string): string {
  const matches = searchCountries(text, 5);
  const found = matches.find((c) => matchesExactly(c, text));
  if (found) return found.id;
  return fail(`No country called "${text}".${matches.length ? ` Did you mean ${matches.map((c) => c.name).join(", ")}?` : ""}`);
}

if (!first) {
  const today = dayIndex(dateKey());
  for (let day = Math.max(0, today); day < Math.max(0, today) + 14; day++) console.log(describe(day));
  console.log(`\n${schedule.length} routes. The schedule starts again after ${dateOfIndex(schedule.length - 1)}.`);
} else if (first === "add") {
  const weeks = Number(rest[0]);
  if (!Number.isInteger(weeks) || weeks < 1) fail("Say how many weeks to add, like: npm run routes -- add 4");
  // Once the schedule has looped, a new length would change which route falls on every later day.
  if (dayIndex(dateKey()) >= schedule.length && !force) fail("The schedule has already looped, so adding weeks would change today's route. Use --force to do it anyway.");
  const start = schedule.length;
  schedule.push(...generateRoutes(schedule, weeks * 7, mulberry32(start)));
  save();
  for (let day = start; day < schedule.length; day++) console.log(describe(day));
} else if (isDate(first)) {
  const day = dayIndex(first);
  if (day < 0) fail(`The first route is on ${dateOfIndex(0)}.`);
  if (rest.length === 0) console.log(describe(day));
  else {
    if (rest.length !== 2) fail('Give a start and a destination, with quotes around longer names: npm run routes -- 2027-01-05 "South Korea" Nepal');
    // Checked against the earliest time zone, where the day may already have begun.
    if (first <= dateKey(new Date(), "Pacific/Kiritimati") && !force) fail(`${first} has already started somewhere, so people may have played it. Use --force to change it anyway.`);
    const route: Route = [findCountry(rest[0]), findCountry(rest[1])];
    const problem = routeProblem(route, day);
    if (problem) fail(`That route won't work: ${problem}.`);
    schedule[day % schedule.length] = route;
    save();
    console.log(describe(day));
  }
} else fail("Try: npm run routes, npm run routes -- 2027-01-05, or npm run routes -- add 4");
