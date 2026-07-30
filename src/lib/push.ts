import { isNative, nativePlatform } from "./native";
import { registerDeviceToken, removeDeviceToken } from "./push.functions";

let currentToken: string | null = null;

type NavigateFn = (path: string) => void;

/**
 * Ask for push permission, register with APNs/FCM and store the token against
 * the signed-in user. Safe to call on the web — it simply returns.
 */
export async function initPushNotifications(navigate: NavigateFn): Promise<void> {
  if (!isNative()) return;
  const platform = nativePlatform();
  if (platform === "web") return;

  const { PushNotifications } = await import("@capacitor/push-notifications");

  const permission = await PushNotifications.checkPermissions();
  let status = permission.receive;
  if (status === "prompt" || status === "prompt-with-rationale") {
    status = (await PushNotifications.requestPermissions()).receive;
  }
  if (status !== "granted") return;

  await PushNotifications.addListener("registration", (token) => {
    currentToken = token.value;
    void registerDeviceToken({ data: { token: token.value, platform } }).catch(() => {
      /* retried on next launch */
    });
  });

  await PushNotifications.addListener("registrationError", () => {
    /* nothing actionable on device */
  });

  await PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
    const link = action.notification.data?.link;
    if (typeof link === "string" && link.startsWith("/")) navigate(link);
  });

  await PushNotifications.register();
}

/** Call on sign-out so the device stops receiving that user's notifications. */
export async function unregisterPushToken(): Promise<void> {
  if (!isNative() || !currentToken) return;
  const token = currentToken;
  currentToken = null;
  await removeDeviceToken({ data: { token } }).catch(() => {
    /* best effort */
  });
}
