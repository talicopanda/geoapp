import { describe, expect, it } from "vitest";
import type { DevicePushRegistrationRequest } from "@geoapp/contracts";
import { InMemoryDevicePushRegistrationRepository, registerDevicePushToken } from "./pushRegistrationApi";

const validRegistration: DevicePushRegistrationRequest = {
  token: "ExponentPushToken[test-token]",
  tokenType: "expo",
  platform: "ios",
  appVersion: "0.1.0",
  gameDataVersion: {
    countries: "countries-v1",
    adjacency: "adjacency-v1",
    assets: "assets-v1",
    scoring: "scoring-v1"
  },
  reminders: {
    enabled: true,
    utcHour: 13,
    utcMinute: 0
  }
};

describe("Push Registration API", () => {
  it("registers a device push token with scheduling metadata", async () => {
    const repository = new InMemoryDevicePushRegistrationRepository();
    const response = await registerDevicePushToken({
      payload: validRegistration,
      repository,
      now: new Date("2026-07-30T12:00:00.000Z")
    });

    expect(response).toEqual({
      deviceId: expect.stringMatching(/^device_/),
      status: "registered",
      registeredAt: "2026-07-30T12:00:00.000Z"
    });
    await expect(repository.findByToken("expo", validRegistration.token)).resolves.toMatchObject({
      platform: "ios",
      appVersion: "0.1.0",
      reminders: {
        enabled: true,
        utcHour: 13,
        utcMinute: 0
      }
    });
  });

  it("rejects invalid registration payloads", async () => {
    const repository = new InMemoryDevicePushRegistrationRepository();

    await expect(
      registerDevicePushToken({
        payload: {
          ...validRegistration,
          platform: "windows"
        },
        repository
      })
    ).rejects.toThrow("platform is invalid.");
  });

  it("updates duplicate tokens without creating a new device id", async () => {
    const repository = new InMemoryDevicePushRegistrationRepository();
    const first = await registerDevicePushToken({
      payload: validRegistration,
      repository,
      now: new Date("2026-07-30T12:00:00.000Z")
    });
    const second = await registerDevicePushToken({
      payload: {
        ...validRegistration,
        appVersion: "0.1.1",
        reminders: {
          enabled: true,
          utcHour: 14,
          utcMinute: 30
        }
      },
      repository,
      now: new Date("2026-07-30T13:00:00.000Z")
    });

    expect(second).toEqual({
      ...first,
      status: "updated"
    });
    await expect(repository.findByToken("expo", validRegistration.token)).resolves.toMatchObject({
      deviceId: first.deviceId,
      appVersion: "0.1.1",
      reminders: {
        enabled: true,
        utcHour: 14,
        utcMinute: 30
      },
      registeredAt: "2026-07-30T12:00:00.000Z",
      updatedAt: "2026-07-30T13:00:00.000Z"
    });
  });
});
