import { parseDevicePushRegistrationRequest, type DevicePushRegistrationRequest, type DevicePushRegistrationResponse } from "@geoapp/contracts";

export type StoredDevicePushRegistration = DevicePushRegistrationRequest & {
  deviceId: string;
  registeredAt: string;
  updatedAt: string;
};

export type DevicePushRegistrationRepository = {
  findByToken(tokenType: DevicePushRegistrationRequest["tokenType"], token: string): Promise<StoredDevicePushRegistration | null>;
  save(registration: StoredDevicePushRegistration): Promise<void>;
};

export class InMemoryDevicePushRegistrationRepository implements DevicePushRegistrationRepository {
  private readonly registrationsByToken = new Map<string, StoredDevicePushRegistration>();

  async findByToken(tokenType: DevicePushRegistrationRequest["tokenType"], token: string): Promise<StoredDevicePushRegistration | null> {
    return this.registrationsByToken.get(tokenKey(tokenType, token)) ?? null;
  }

  async save(registration: StoredDevicePushRegistration): Promise<void> {
    this.registrationsByToken.set(tokenKey(registration.tokenType, registration.token), registration);
  }
}

export async function registerDevicePushToken(options: {
  payload: unknown;
  repository: DevicePushRegistrationRepository;
  now?: Date;
}): Promise<DevicePushRegistrationResponse> {
  const request = parseDevicePushRegistrationRequest(options.payload);
  const now = options.now ?? new Date();
  const existing = await options.repository.findByToken(request.tokenType, request.token);

  const registration: StoredDevicePushRegistration = {
    ...request,
    deviceId: existing?.deviceId ?? deviceIdFromToken(request.tokenType, request.token),
    registeredAt: existing?.registeredAt ?? now.toISOString(),
    updatedAt: now.toISOString()
  };

  await options.repository.save(registration);

  return {
    deviceId: registration.deviceId,
    status: existing ? "updated" : "registered",
    registeredAt: registration.registeredAt
  };
}

function tokenKey(tokenType: string, token: string): string {
  return `${tokenType}:${token}`;
}

function deviceIdFromToken(tokenType: string, token: string): string {
  const input = tokenKey(tokenType, token);
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) >>> 0;
  }
  return `device_${hash.toString(16).padStart(8, "0")}`;
}
