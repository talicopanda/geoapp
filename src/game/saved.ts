type Fields = Record<string, unknown>;

export const isRecord = (value: unknown): value is Fields => typeof value === "object" && value !== null && !Array.isArray(value);
export const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

/** Everything saved under a key, or nothing if it's missing, damaged or blocked. The caller checks each part. */
export function readSaved(key: string, storage?: Pick<Storage, "getItem">): Fields {
  try {
    // Reading `localStorage` itself throws when a browser blocks storage, so it has to happen in here.
    const saved: unknown = JSON.parse((storage ?? localStorage).getItem(key) ?? "{}");
    return isRecord(saved) ? saved : {};
  } catch {
    return {};
  }
}

export function writeSaved(key: string, value: unknown, storage?: Pick<Storage, "setItem">) {
  try {
    (storage ?? localStorage).setItem(key, JSON.stringify(value));
  } catch {
    // Private browsing can refuse storage. The game still works for this visit.
  }
}

/** Drops the entries that fail the check and keeps the rest. */
export function keepValid<T>(value: unknown, isValid: (entry: unknown, key: string) => entry is T): Record<string, T> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, T] => isValid(entry[1], entry[0])));
}
