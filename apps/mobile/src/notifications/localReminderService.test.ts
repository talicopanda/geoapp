import { describe, expect, it, vi } from "vitest";
import { scheduleLocalDailyReminder, type LocalReminderNativeAdapter, type LocalReminderStore } from "./localReminderService";
import type { LocalNotificationRegistrationState } from "./localNotificationRegistration";

const reminders = {
  enabled: true,
  utcHour: 13,
  utcMinute: 0
};

function reminderStore(): LocalReminderStore {
  return {
    saveDeclined: vi.fn(async (): Promise<LocalNotificationRegistrationState> => ({
      status: "declined",
      updatedAt: "2026-07-31T12:00:00.000Z"
    })),
    saveScheduled: vi.fn(async (options): Promise<LocalNotificationRegistrationState> => ({
      status: "scheduled",
      scheduledNotificationId: options.scheduledNotificationId,
      reminders: options.reminders,
      updatedAt: "2026-07-31T12:00:00.000Z"
    }))
  };
}

describe("local reminder service", () => {
  it("schedules a local daily reminder after permission is granted", async () => {
    const adapter: LocalReminderNativeAdapter = {
      getPermissionStatus: vi.fn(async () => "granted" as const),
      requestPermission: vi.fn(async () => "granted" as const),
      scheduleDailyReminder: vi.fn(async () => "geoapp.daily-route-reminder")
    };
    const store = reminderStore();

    const result = await scheduleLocalDailyReminder({
      adapter,
      store,
      reminders
    });

    expect(result.status).toBe("scheduled");
    expect(adapter.requestPermission).not.toHaveBeenCalled();
    expect(adapter.scheduleDailyReminder).toHaveBeenCalledWith(reminders);
    expect(store.saveScheduled).toHaveBeenCalledWith({
      scheduledNotificationId: "geoapp.daily-route-reminder",
      reminders
    });
  });

  it("persists declined permission without scheduling a reminder", async () => {
    const adapter: LocalReminderNativeAdapter = {
      getPermissionStatus: vi.fn(async () => "undetermined" as const),
      requestPermission: vi.fn(async () => "denied" as const),
      scheduleDailyReminder: vi.fn(async () => "geoapp.daily-route-reminder")
    };
    const store = reminderStore();

    const result = await scheduleLocalDailyReminder({
      adapter,
      store,
      reminders
    });

    expect(result.status).toBe("declined");
    expect(adapter.scheduleDailyReminder).not.toHaveBeenCalled();
    expect(store.saveDeclined).toHaveBeenCalledOnce();
  });

  it("requests permission before scheduling when notification status is unknown", async () => {
    const adapter: LocalReminderNativeAdapter = {
      getPermissionStatus: vi.fn(async () => "undetermined" as const),
      requestPermission: vi.fn(async () => "granted" as const),
      scheduleDailyReminder: vi.fn(async () => "geoapp.daily-route-reminder")
    };

    const result = await scheduleLocalDailyReminder({
      adapter,
      store: reminderStore(),
      reminders
    });

    expect(result.status).toBe("scheduled");
    expect(adapter.requestPermission).toHaveBeenCalledOnce();
    expect(adapter.scheduleDailyReminder).toHaveBeenCalledOnce();
  });
});
