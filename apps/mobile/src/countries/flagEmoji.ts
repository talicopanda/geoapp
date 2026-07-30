import type { Country, CountryId } from "@geoapp/contracts";
import type { DailyPuzzleState } from "@geoapp/game-engine";

export function flagEmojiForCountry(country: Pick<Country, "aliases">): string {
  const alpha2 = country.aliases.find((alias) => /^[A-Z]{2}$/.test(alias));
  if (!alpha2) return String.fromCodePoint(0x2691);
  return [...alpha2].map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0))).join("");
}

export function flagEmojiForCountryId(state: DailyPuzzleState, countryId: CountryId): string {
  const country = state.countries.find((item) => item.id === countryId);
  return country ? flagEmojiForCountry(country) : String.fromCodePoint(0x2691);
}
