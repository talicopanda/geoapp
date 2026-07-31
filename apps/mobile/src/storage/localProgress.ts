import AsyncStorage from "@react-native-async-storage/async-storage";

const keyPrefix = "geoapp.dailyAttempt";

export async function loadDailyAttempt(date: string): Promise<string | null> {
  return AsyncStorage.getItem(keyFor(date));
}

export async function saveDailyAttempt(date: string, serializedAttempt: string): Promise<void> {
  await AsyncStorage.setItem(keyFor(date), serializedAttempt);
}

export async function clearDailyAttempt(date: string): Promise<void> {
  await AsyncStorage.removeItem(keyFor(date));
}

export async function clearAllDailyAttempts(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const dailyAttemptKeys = keys.filter((key) => key.startsWith(`${keyPrefix}.`));
  if (dailyAttemptKeys.length > 0) {
    await AsyncStorage.multiRemove(dailyAttemptKeys);
  }
}

function keyFor(date: string): string {
  return `${keyPrefix}.${date}`;
}
