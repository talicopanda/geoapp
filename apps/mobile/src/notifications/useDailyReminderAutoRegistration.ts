import { useEffect } from "react";
import { createExpoLocalReminderAdapter } from "./expoLocalReminderAdapter";
import { loadNotificationRegistrationState, saveNotificationDeclined, saveNotificationScheduled } from "./localNotificationRegistration";
import { scheduleLocalDailyReminder } from "./localReminderService";

const defaultReminder = {
  enabled: true,
  utcHour: 13,
  utcMinute: 0
} as const;

export function useDailyReminderAutoRegistration() {
  useEffect(() => {
    let cancelled = false;

    async function requestReminderPermission() {
      const currentState = await loadNotificationRegistrationState();
      if (cancelled || currentState.status === "scheduled" || currentState.status === "registered" || currentState.status === "declined") {
        return;
      }

      await scheduleLocalDailyReminder({
        adapter: createExpoLocalReminderAdapter(),
        store: {
          saveDeclined: () => saveNotificationDeclined(),
          saveScheduled: (options) => saveNotificationScheduled(options)
        },
        reminders: defaultReminder
      }).catch(() => undefined);
    }

    requestReminderPermission();

    return () => {
      cancelled = true;
    };
  }, []);
}
