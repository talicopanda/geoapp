import AsyncStorage from "@react-native-async-storage/async-storage";
import type { DailyReminderSettings, DevicePushRegistrationResponse } from "@geoapp/contracts";

const registrationStateKey = "geoapp.notificationRegistration";

export type LocalNotificationRegistrationState =
  | {
      status: "unknown";
    }
  | {
      status: "declined";
      updatedAt: string;
    }
  | {
      status: "registered";
      deviceId: string;
      tokenType: "expo";
      platform: "ios" | "android";
      registeredAt: string;
      updatedAt: string;
    }
  | {
      status: "scheduled";
      scheduledNotificationId: string;
      reminders: DailyReminderSettings;
      updatedAt: string;
    };

export async function loadNotificationRegistrationState(): Promise<LocalNotificationRegistrationState> {
  const serialized = await AsyncStorage.getItem(registrationStateKey);
  if (!serialized) return { status: "unknown" };

  try {
    return JSON.parse(serialized) as LocalNotificationRegistrationState;
  } catch {
    return { status: "unknown" };
  }
}

export async function saveNotificationDeclined(now = new Date()): Promise<LocalNotificationRegistrationState> {
  const state: LocalNotificationRegistrationState = {
    status: "declined",
    updatedAt: now.toISOString()
  };
  await AsyncStorage.setItem(registrationStateKey, JSON.stringify(state));
  return state;
}

export async function saveNotificationRegistered(options: {
  response: DevicePushRegistrationResponse;
  tokenType: "expo";
  platform: "ios" | "android";
  now?: Date;
}): Promise<LocalNotificationRegistrationState> {
  const state: LocalNotificationRegistrationState = {
    status: "registered",
    deviceId: options.response.deviceId,
    tokenType: options.tokenType,
    platform: options.platform,
    registeredAt: options.response.registeredAt,
    updatedAt: (options.now ?? new Date()).toISOString()
  };
  await AsyncStorage.setItem(registrationStateKey, JSON.stringify(state));
  return state;
}

export async function saveNotificationScheduled(options: {
  scheduledNotificationId: string;
  reminders: DailyReminderSettings;
  now?: Date;
}): Promise<LocalNotificationRegistrationState> {
  const state: LocalNotificationRegistrationState = {
    status: "scheduled",
    scheduledNotificationId: options.scheduledNotificationId,
    reminders: options.reminders,
    updatedAt: (options.now ?? new Date()).toISOString()
  };
  await AsyncStorage.setItem(registrationStateKey, JSON.stringify(state));
  return state;
}
