import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Native app shell for Android and iOS.
 * The app loads the deployed LOOME site (LOOME_APP_URL, e.g. https://loome.vercel.app), so it
 * always runs the latest version and signs in against the same API. Without a connection it shows
 * the bundled offline page. Set LOOME_APP_URL before `npx cap sync`.
 */
const appUrl = process.env.LOOME_APP_URL?.replace(/\/+$/, '');

const config: CapacitorConfig = {
  appId: 'app.loome.marketplace',
  appName: 'LOOME',
  webDir: 'dist',
  server: appUrl
    ? { url: appUrl, cleartext: appUrl.startsWith('http://'), errorPath: 'offline.html' }
    : undefined,
  backgroundColor: '#F7F3EC',
  plugins: {
    // Inject --safe-area-inset-* CSS variables; the web app pads around notches and system bars.
    SystemBars: { insetsHandling: 'css', style: 'LIGHT' },
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: 'never',
    limitsNavigationsToAppBoundDomains: false,
  },
};

export default config;
