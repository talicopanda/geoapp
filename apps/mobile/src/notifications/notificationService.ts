import type { DataVersion, DevicePushRegistrationRequest, DevicePushRegistrationResponse } from "@geoapp/contracts";
import type { LocalNotificationRegistrationState } from "./localNotificationRegistration";

export type NotificationPermissionStatus = "granted" | "denied" | "undetermined";

export type NotificationNativeAdapter = {
  platform: "ios" | "android";
  getPermissionStatus: () => Promise<NotificationPermissionStatus>;
  requestPermission: () => Promise<NotificationPermissionStatus>;
  getExpoPushToken: () => Promise<string>;
};

export type NotificationRegistrationStore = {
  saveDeclined: () => Promise<LocalNotificationRegistrationState>;
  saveRegistered: (options: {
    response: DevicePushRegistrationResponse;
    tokenType: "expo";
    platform: "ios" | "android";
  }) => Promise<LocalNotificationRegistrationState>;
};

export type NotificationRegistrationClient = {
  register: (registration: DevicePushRegistrationRequest) => Promise<DevicePushRegistrationResponse>;
};

export type DailyReminderPreference = {
  enabled: true;
  utcHour: number;
  utcMinute: number;
};

export type DailyReminderRegistrationResult =
  | {
      status: "registered";
      localState: LocalNotificationRegistrationState;
    }
  | {
      status: "declined";
      localState: LocalNotificationRegistrationState;
    };

export async function registerForDailyReminderNotifications(options: {
  adapter: NotificationNativeAdapter;
  client: NotificationRegistrationClient;
  store: NotificationRegistrationStore;
  appVersion: string;
  gameDataVersion: DataVersion;
  reminder: DailyReminderPreference;
}): Promise<DailyReminderRegistrationResult> {
  const existingStatus = await options.adapter.getPermissionStatus();
  const finalStatus = existingStatus === "granted" ? existingStatus : await options.adapter.requestPermission();

  if (finalStatus !== "granted") {
    return {
      status: "declined",
      localState: await options.store.saveDeclined()
    };
  }

  const token = await options.adapter.getExpoPushToken();
  const response = await options.client.register({
    token,
    tokenType: "expo",
    platform: options.adapter.platform,
    appVersion: options.appVersion,
    gameDataVersion: options.gameDataVersion,
    reminders: {
      enabled: options.reminder.enabled,
      utcHour: options.reminder.utcHour,
      utcMinute: options.reminder.utcMinute
    }
  });

  return {
    status: "registered",
    localState: await options.store.saveRegistered({
      response,
      tokenType: "expo",
      platform: options.adapter.platform
    })
  };
}
