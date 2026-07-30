import { Capacitor } from "@capacitor/core";

/**
 * Native shell bootstrap. Every call is a no-op in a normal browser, so the
 * deployed web app behaves exactly as before.
 */
export function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function nativePlatform(): "ios" | "android" | "web" {
  try {
    const p = Capacitor.getPlatform();
    return p === "ios" || p === "android" ? p : "web";
  } catch {
    return "web";
  }
}

type NavigateFn = (path: string) => void;

let started = false;

/** Wire status bar, splash, deep links, hardware back and offline awareness. */
export async function initNativeShell(navigate: NavigateFn): Promise<void> {
  if (started || !isNative()) return;
  started = true;

  document.documentElement.classList.add("is-native", `is-${nativePlatform()}`);

  const [{ StatusBar, Style }, { SplashScreen }, { App }, { Network }] = await Promise.all([
    import("@capacitor/status-bar"),
    import("@capacitor/splash-screen"),
    import("@capacitor/app"),
    import("@capacitor/network"),
  ]);

  try {
    // Light style = dark icons on our cream chrome.
    await StatusBar.setStyle({ style: Style.Light });
    if (nativePlatform() === "android") {
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setBackgroundColor({ color: "#faf7f2" });
    }
  } catch {
    /* status bar is cosmetic */
  }

  // Deep links: loome://product/123 and https://loom-fashion-ai.lovable.app/product/123
  App.addListener("appUrlOpen", ({ url }) => {
    try {
      const parsed = new URL(url);
      const path = `${parsed.pathname}${parsed.search}${parsed.hash}` || "/";
      navigate(path.startsWith("/") ? path : `/${path}`);
    } catch {
      /* ignore malformed links */
    }
  });

  // Android hardware back button: go back in history, exit at the root.
  App.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void App.exitApp();
  });

  Network.addListener("networkStatusChange", (status) => {
    document.documentElement.classList.toggle("is-offline", !status.connected);
  });
  try {
    const status = await Network.getStatus();
    document.documentElement.classList.toggle("is-offline", !status.connected);
  } catch {
    /* assume online */
  }

  try {
    await SplashScreen.hide({ fadeOutDuration: 250 });
  } catch {
    /* splash may already be hidden */
  }
}

/** Light haptic feedback; silently ignored on the web. */
export async function tapFeedback(): Promise<void> {
  if (!isNative()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    /* haptics are optional */
  }
}
