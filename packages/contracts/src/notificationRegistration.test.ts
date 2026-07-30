import { describe, expect, it } from "vitest";
import { parseDevicePushRegistrationRequest, type DevicePushRegistrationRequest } from "./index";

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

describe("device push registration contract", () => {
  it("parses a valid Expo push registration payload", () => {
    expect(parseDevicePushRegistrationRequest(validRegistration)).toEqual(validRegistration);
  });

  it("rejects invalid token provider payloads", () => {
    expect(() =>
      parseDevicePushRegistrationRequest({
        ...validRegistration,
        tokenType: "apns"
      })
    ).toThrow("tokenType is invalid.");
  });

  it("rejects invalid reminder time payloads", () => {
    expect(() =>
      parseDevicePushRegistrationRequest({
        ...validRegistration,
        reminders: {
          enabled: true,
          utcHour: 24,
          utcMinute: 0
        }
      })
    ).toThrow("reminders.utcHour must be an integer from 0 to 23.");
  });
});
