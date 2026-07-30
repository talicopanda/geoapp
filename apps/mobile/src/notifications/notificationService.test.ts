import { describe, expect, it, vi } from "vitest";
import type { DevicePushRegistrationRequest } from "@geoapp/contracts";
import { registerForDailyReminderNotifications, type NotificationNativeAdapter, type NotificationRegistrationStore } from "./notificationService";
import type { LocalNotificationRegistrationState } from "./localNotificationRegistration";

const gameDataVersion = {
  countries: "countries-v1",
  adjacency: "adjacency-v1",
  assets: "assets-v1",
  scoring: "scoring-v1"
};

function notificationStore(): NotificationRegistrationStore {
  return {
    saveDeclined: vi.fn(async (): Promise<LocalNotificationRegistrationState> => ({
      status: "declined",
      updatedAt: "2026-07-30T12:00:00.000Z"
    })),
    saveRegistered: vi.fn(async (options): Promise<LocalNotificationRegistrationState> => ({
      status: "registered",
      deviceId: options.response.deviceId,
      tokenType: options.tokenType,
      platform: options.platform,
      registeredAt: options.response.registeredAt,
      updatedAt: "2026-07-30T12:00:00.000Z"
    }))
  };
}

describe("notification service", () => {
  it("registers an Expo push token with app and game-data metadata", async () => {
    const adapter: NotificationNativeAdapter = {
      platform: "ios",
      getPermissionStatus: vi.fn(async () => "granted" as const),
      requestPermission: vi.fn(async () => "granted" as const),
      getExpoPushToken: vi.fn(async () => "ExponentPushToken[test-token]")
    };
    const registeredPayloads: DevicePushRegistrationRequest[] = [];
    const store = notificationStore();

    const result = await registerForDailyReminderNotifications({
      adapter,
      client: {
        register: async (registration) => {
          registeredPayloads.push(registration);
          return {
            deviceId: "device_1234",
            status: "registered",
            registeredAt: "2026-07-30T12:00:00.000Z"
          };
        }
      },
      store,
      appVersion: "0.1.0",
      gameDataVersion,
      reminder: {
        enabled: true,
        utcHour: 13,
        utcMinute: 0
      }
    });

    expect(result.status).toBe("registered");
    expect(adapter.requestPermission).not.toHaveBeenCalled();
    expect(registeredPayloads).toEqual([
      {
        token: "ExponentPushToken[test-token]",
        tokenType: "expo",
        platform: "ios",
        appVersion: "0.1.0",
        gameDataVersion,
        reminders: {
          enabled: true,
          utcHour: 13,
          utcMinute: 0
        }
      }
    ]);
    expect(store.saveRegistered).toHaveBeenCalledOnce();
  });

  it("persists declined permission without calling the server", async () => {
    const adapter: NotificationNativeAdapter = {
      platform: "ios",
      getPermissionStatus: vi.fn(async () => "undetermined" as const),
      requestPermission: vi.fn(async () => "denied" as const),
      getExpoPushToken: vi.fn(async () => "ExponentPushToken[test-token]")
    };
    const register = vi.fn();
    const store = notificationStore();

    const result = await registerForDailyReminderNotifications({
      adapter,
      client: {
        register
      },
      store,
      appVersion: "0.1.0",
      gameDataVersion,
      reminder: {
        enabled: true,
        utcHour: 13,
        utcMinute: 0
      }
    });

    expect(result.status).toBe("declined");
    expect(register).not.toHaveBeenCalled();
    expect(adapter.getExpoPushToken).not.toHaveBeenCalled();
    expect(store.saveDeclined).toHaveBeenCalledOnce();
  });
});
