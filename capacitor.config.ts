import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Loome native shell (iOS + Android).
 *
 * Loome runs on a server-rendered stack, so the native app loads the deployed
 * site inside the Capacitor WebView instead of shipping a static bundle.
 * `mobile/www` is only the offline fallback shell.
 *
 * Point `server.url` at your preview URL while developing, and at the
 * published/custom domain for store builds.
 */
const config: CapacitorConfig = {
  appId: "app.lovable.loome",
  appName: "Loome",
  webDir: "mobile/www",
  server: {
    url: "https://loom-fashion-ai.lovable.app",
    hostname: "loom-fashion-ai.lovable.app",
    androidScheme: "https",
    iosScheme: "https",
    cleartext: false,
    allowNavigation: [
      "loom-fashion-ai.lovable.app",
      "*.lovable.app",
      "*.supabase.co",
      "accounts.google.com",
      "appleid.apple.com",
    ],
  },
  ios: {
    contentInset: "never",
    backgroundColor: "#faf7f2",
    limitsNavigationsToAppBoundDomains: false,
  },
  android: {
    backgroundColor: "#faf7f2",
    // Android 16 (targetSdk 36) security posture: HTTPS only, no remote
    // debugging in release builds, and no mixed content in the WebView.
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    useLegacyBridge: false,
  },

  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: false,
      backgroundColor: "#faf7f2",
      androidSplashResourceName: "splash",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#faf7f2",
      overlaysWebView: false,
    },
    Keyboard: {
      resize: "native",
      resizeOnFullScreen: true,
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
