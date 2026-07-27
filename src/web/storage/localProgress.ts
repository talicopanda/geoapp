import { deserializeAttempt, serializeAttempt, type DailyAttempt } from "../../shared/domain/dailyPuzzle";

const storagePrefix = "geoapp:daily-attempt:";

export function loadDailyAttempt(date: string, storage: Storage = window.localStorage): DailyAttempt | null {
  return deserializeAttempt(storage.getItem(storageKey(date)));
}

export function saveDailyAttempt(date: string, attempt: DailyAttempt, storage: Storage = window.localStorage): void {
  storage.setItem(storageKey(date), serializeAttempt(attempt));
}

function storageKey(date: string): string {
  return `${storagePrefix}${date}`;
}
