# LOOME on Android and iPhone

LOOME is one app for everyone. Customers, sellers (tailors, designers, boutiques) and admins all install the same app and sign in with their own account. The app then opens the right space: shopping, the seller dashboard, or the admin portal.

There are two ways to install it. Both run the same LOOME, connected to the same database.

| | Android 15 (and Android 7+) | iPhone, iOS 17 (and iOS 15+) |
|---|---|---|
| **Native app** | APK built automatically on GitHub. Download it and install | Xcode project is ready. Installing on an iPhone needs an Apple Developer account (TestFlight) |
| **Installable web app** | Chrome → menu → *Install app* | Safari → Share → *Add to Home Screen* |

Both versions open full screen from a home-screen icon, handle notches and the status bar, and show an offline page when there's no connection.

> The apps load your deployed site (see [DEPLOY.md](DEPLOY.md)). Deploy to Vercel first and note the address, for example `https://loome-ai-fashion.vercel.app`.

## Android app (APK)

### One-time setup
1. In GitHub, open the repository's **Settings → Secrets and variables → Actions → Variables**, and add a variable named `LOOME_APP_URL` set to your Vercel address.
2. Open **Actions → Android app → Run workflow**.

From then on, every push to `main` that changes the app rebuilds it automatically.

### Installing on the phone
1. On the phone, open
   `https://github.com/Abhiram-pixel123/Loome-AI-Fashion/releases/download/android-latest/loome-android.apk`
   (or the **Get the app** page inside LOOME).
2. Open the downloaded file. If Android asks, allow your browser to install unknown apps.
3. Tap **Install**.

This is a test build from outside Google Play, so Android shows a warning before installing.

### Keeping installs updatable (optional)
Without a signing key, CI builds a *debug-signed* APK. Each build may be signed differently, so to update you may need to uninstall the old version first. To give every build the same signature, create a keystore once:

```bash
keytool -genkeypair -v -keystore loome.jks -alias loome -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 loome.jks   # macOS: base64 -i loome.jks
```

Then add two repository **secrets**: `ANDROID_KEYSTORE_BASE64` (the base64 output) and `ANDROID_KEYSTORE_PASSWORD`. Keep `loome.jks` safe. Google Play requires the same key for every future update.

### Google Play (later)
Build an app bundle with `./gradlew bundleRelease` in `client/android` using the same keystore, then upload it in the Google Play Console (one-time $25 registration).

## iPhone app

### Today: install from Safari (no account needed)
1. Open your LOOME address in **Safari** on the iPhone.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.

### Native iPhone app (TestFlight / App Store)
Apple only allows apps on iPhones if they are signed with an Apple Developer account ($99/year), and building one needs a Mac with Xcode 26 or newer.

```bash
cd client
npm ci
LOOME_APP_URL=https://your-app.vercel.app npm run app:sync
npm run app:ios          # opens Xcode
```

In Xcode, choose your team under *Signing & Capabilities*, then *Product → Archive → Distribute App → TestFlight*. Testers install it through the TestFlight app.

Every push also runs the **iOS app** workflow on GitHub. It checks that the iPhone project compiles, using Apple's simulator SDK (no signing).

## For developers

- Native shell: [Capacitor 8](https://capacitorjs.com) in `client/android` and `client/ios`, configured in `client/capacitor.config.ts`. Minimum Android 7 (API 24), target API 36; minimum iOS 15.
- The native app loads `LOOME_APP_URL`, so web updates reach the app without a new install. Rebuild the app only when native settings, icons or the address change.
- Icons and splash screens come from `client/resources/`. Regenerate them with `npm run app:icons`.
- The installable web app uses `client/public/manifest.webmanifest` and `client/public/sw.js`. The service worker never caches `/api` responses.
