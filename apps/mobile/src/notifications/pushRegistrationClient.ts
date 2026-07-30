import { devicePushRegistrationEndpoint, type DevicePushRegistrationRequest, type DevicePushRegistrationResponse } from "@geoapp/contracts";

const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";

type Fetcher = typeof fetch;

export async function registerDevicePushTokenWithServer(options: {
  registration: DevicePushRegistrationRequest;
  fetcher?: Fetcher;
}): Promise<DevicePushRegistrationResponse> {
  const fetcher = options.fetcher ?? fetch;
  const response = await fetcher(`${apiBaseUrl}${devicePushRegistrationEndpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(options.registration)
  });

  if (!response.ok) {
    throw new Error("Unable to register this device for Daily Route reminders.");
  }

  return (await response.json()) as DevicePushRegistrationResponse;
}
