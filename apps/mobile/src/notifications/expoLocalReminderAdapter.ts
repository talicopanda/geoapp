import * as Notifications from "expo-notifications";
import type { DailyReminderSettings } from "@geoapp/contracts";
import type { LocalReminderNativeAdapter } from "./localReminderService";
import type { NotificationPermissionStatus } from "./notificationService";

export function createExpoLocalReminderAdapter(): LocalReminderNativeAdapter {
  return {
    getPermissionStatus: async () => normalizePermissionStatus((await Notifications.getPermissionsAsync()).status),
    requestPermission: async () => normalizePermissionStatus((await Notifications.requestPermissionsAsync()).status),
    scheduleDailyReminder: async (reminders) => scheduleDailyRouteReminder(reminders)
  };
}

async function scheduleDailyRouteReminder(reminders: DailyReminderSettings): Promise<string> {
  await Notifications.cancelScheduledNotificationAsync("geoapp.daily-route-reminder").catch(() => undefined);
  return Notifications.scheduleNotificationAsync({
    identifier: "geoapp.daily-route-reminder",
    content: {
      title: "Daily Route is ready",
      body: "Today's country route is waiting.",
      data: {
        screen: "daily-route"
      }
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
      repeats: true,
      timezone: "UTC",
      hour: reminders.utcHour,
      minute: reminders.utcMinute
    }
  });
}

function normalizePermissionStatus(status: Notifications.PermissionStatus): NotificationPermissionStatus {
  if (status === "granted") return "granted";
  if (status === "denied") return "denied";
  return "undetermined";
}
