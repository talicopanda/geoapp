import AsyncStorage from "@react-native-async-storage/async-storage";

const keyPrefix = "geoapp.dailyAttempt";

export async function loadDailyAttempt(date: string): Promise<string | null> {
  return AsyncStorage.getItem(keyFor(date));
}

export async function saveDailyAttempt(date: string, serializedAttempt: string): Promise<void> {
  await AsyncStorage.setItem(keyFor(date), serializedAttempt);
}

function keyFor(date: string): string {
  return `${keyPrefix}.${date}`;
}
