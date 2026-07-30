#!/usr/bin/env bash
#
# Loome — prepare the Android project with the Android 16 security posture.
#
#   bash scripts/android-prepare.sh
#
# Safe to re-run. It adds the android platform if missing, applies the
# targetSdk 36 + HTTPS-only overrides, patches AndroidManifest.xml, then syncs.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ ! -d android ]; then
  echo "==> Adding android platform"
  npx cap add android
fi

echo "==> Applying SDK levels (targetSdk 36 / Android 16)"
cp mobile/android-overrides/variables.gradle android/variables.gradle

echo "==> Applying network security config (HTTPS only)"
mkdir -p android/app/src/main/res/xml
cp mobile/android-overrides/network_security_config.xml \
   android/app/src/main/res/xml/network_security_config.xml

MANIFEST="android/app/src/main/AndroidManifest.xml"
echo "==> Patching $MANIFEST"
if ! grep -q 'android:networkSecurityConfig' "$MANIFEST"; then
  perl -0pi -e 's/(<application\b)/$1\n        android:networkSecurityConfig="\@xml\/network_security_config"/' "$MANIFEST"
fi
if grep -q 'android:usesCleartextTraffic' "$MANIFEST"; then
  perl -0pi -e 's/android:usesCleartextTraffic="true"/android:usesCleartextTraffic="false"/g' "$MANIFEST"
else
  perl -0pi -e 's/(<application\b)/$1\n        android:usesCleartextTraffic="false"/' "$MANIFEST"
fi

echo "==> Syncing Capacitor"
npx cap sync android

echo
echo "==> Verification"
grep -E 'minSdkVersion|compileSdkVersion|targetSdkVersion' android/variables.gradle
grep -E 'usesCleartextTraffic|networkSecurityConfig' "$MANIFEST"
echo
echo "Done. Build with:"
echo "  cd android && ./gradlew assembleRelease   # APK"
echo "  cd android && ./gradlew bundleRelease     # AAB for Play Store"
