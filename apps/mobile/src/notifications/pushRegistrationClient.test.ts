import { describe, expect, it } from "vitest";
import { devicePushRegistrationEndpoint, type DevicePushRegistrationRequest } from "@geoapp/contracts";
import { registerDevicePushTokenWithServer } from "./pushRegistrationClient";

const registration: DevicePushRegistrationRequest = {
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

describe("push registration client", () => {
  it("posts device registration payloads to the app server", async () => {
    const requests: Array<{ url: string; init: RequestInit | undefined }> = [];
    const response = await registerDevicePushTokenWithServer({
      registration,
      fetcher: async (url, init) => {
        requests.push({ url: String(url), init });
        return {
          ok: true,
          json: async () => ({
            deviceId: "device_1234",
            status: "registered",
            registeredAt: "2026-07-30T12:00:00.000Z"
          })
        } as Response;
      }
    });

    expect(response.deviceId).toBe("device_1234");
    expect(requests).toEqual([
      {
        url: `http://127.0.0.1:8787${devicePushRegistrationEndpoint}`,
        init: {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(registration)
        }
      }
    ]);
  });
});
