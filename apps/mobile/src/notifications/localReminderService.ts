import type { DailyReminderSettings } from "@geoapp/contracts";
import type { LocalNotificationRegistrationState } from "./localNotificationRegistration";
import type { NotificationPermissionStatus } from "./notificationService";

export type LocalReminderNativeAdapter = {
  getPermissionStatus: () => Promise<NotificationPermissionStatus>;
  requestPermission: () => Promise<NotificationPermissionStatus>;
  scheduleDailyReminder: (reminders: DailyReminderSettings) => Promise<string>;
};

export type LocalReminderStore = {
  saveDeclined: () => Promise<LocalNotificationRegistrationState>;
  saveScheduled: (options: {
    scheduledNotificationId: string;
    reminders: DailyReminderSettings;
  }) => Promise<LocalNotificationRegistrationState>;
};

export type LocalReminderResult =
  | {
      status: "scheduled";
      localState: LocalNotificationRegistrationState;
    }
  | {
      status: "declined";
      localState: LocalNotificationRegistrationState;
    };

export async function scheduleLocalDailyReminder(options: {
  adapter: LocalReminderNativeAdapter;
  store: LocalReminderStore;
  reminders: DailyReminderSettings;
}): Promise<LocalReminderResult> {
  const existingStatus = await options.adapter.getPermissionStatus();
  const finalStatus = existingStatus === "granted" ? existingStatus : await options.adapter.requestPermission();

  if (finalStatus !== "granted") {
    return {
      status: "declined",
      localState: await options.store.saveDeclined()
    };
  }

  const scheduledNotificationId = await options.adapter.scheduleDailyReminder(options.reminders);
  return {
    status: "scheduled",
    localState: await options.store.saveScheduled({
      scheduledNotificationId,
      reminders: options.reminders
    })
  };
}
