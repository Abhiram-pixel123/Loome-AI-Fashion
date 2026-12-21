/** Where LOOME is running: browser tab, installed web app, or the native app shell. */
type CapacitorGlobal = { isNativePlatform?: () => boolean; getPlatform?: () => string };
declare global {
  interface Window { Capacitor?: CapacitorGlobal }
}
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const isNativeApp = () => !!window.Capacitor?.isNativePlatform?.();
export const isStandalone = () =>
  isNativeApp() || window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = () => /android/i.test(navigator.userAgent);

// Chrome fires beforeinstallprompt once, possibly before React mounts, so capture it at startup.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}
export const getInstallPrompt = () => deferred;
export const onInstallPromptChange = (l: () => void) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD || isNativeApp()) return;
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => undefined));
}

/** Android APK built by GitHub Actions (see MOBILE.md). */
export const ANDROID_APK_URL =
  import.meta.env.VITE_ANDROID_APK_URL || 'https://github.com/Abhiram-pixel123/Loome-AI-Fashion/releases/download/android-latest/loome-android.apk';
