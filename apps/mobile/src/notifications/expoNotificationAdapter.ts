import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { NotificationNativeAdapter, NotificationPermissionStatus } from "./notificationService";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true
  })
});

export function createExpoNotificationAdapter(): NotificationNativeAdapter {
  return {
    platform: Platform.OS === "android" ? "android" : "ios",
    getPermissionStatus: async () => normalizePermissionStatus((await Notifications.getPermissionsAsync()).status),
    requestPermission: async () => normalizePermissionStatus((await Notifications.requestPermissionsAsync()).status),
    getExpoPushToken: async () => {
      const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
      if (!projectId || typeof projectId !== "string") {
        throw new Error("Expo project id is required before push notifications can be enabled.");
      }
      return (
        await Notifications.getExpoPushTokenAsync({
          projectId
        })
      ).data;
    }
  };
}

function normalizePermissionStatus(status: Notifications.PermissionStatus): NotificationPermissionStatus {
  if (status === "granted") return "granted";
  if (status === "denied") return "denied";
  return "undetermined";
}
