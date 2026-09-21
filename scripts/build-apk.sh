#!/bin/sh
# Builds the Android release APK with Expo secrets inlined from Infisical.
# Usage: sh scripts/build-apk.sh [infisical-env]   (default: dev)
set -e

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV="${1:-dev}"
cd "$ROOT/client"

# Locate the Android SDK for gradle when the shell didn't set ANDROID_HOME
# (non-interactive shells often don't source the profile that sets it).
if [ -z "${ANDROID_HOME:-}" ] && [ -d "$HOME/Library/Android/sdk" ]; then
  export ANDROID_HOME="$HOME/Library/Android/sdk"
fi

infisical run --env="$ENV" -- sh -c '
  export EXPO_PUBLIC_API_BASE_URL="${EXPO_PUBLIC_API_BASE_URL:-$EXPO_API_BASE_URL}"
  export EXPO_PUBLIC_FIREBASE_API_KEY="${EXPO_PUBLIC_FIREBASE_API_KEY:-$EXPO_FIREBASE_API_KEY}"
  export EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN="${EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN:-$EXPO_FIREBASE_AUTH_DOMAIN}"
  export EXPO_PUBLIC_FIREBASE_PROJECT_ID="${EXPO_PUBLIC_FIREBASE_PROJECT_ID:-$EXPO_FIREBASE_PROJECT_ID}"
  export EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET="${EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET:-$EXPO_FIREBASE_STORAGE_BUCKET}"
  export EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="${EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:-$EXPO_FIREBASE_MESSAGING_SENDER_ID}"
  export EXPO_PUBLIC_FIREBASE_APP_ID="${EXPO_PUBLIC_FIREBASE_APP_ID:-$EXPO_FIREBASE_APP_ID}"
  export EXPO_PUBLIC_FIREBASE_VAPID_KEY="${EXPO_PUBLIC_FIREBASE_VAPID_KEY:-$EXPO_FIREBASE_VAPID_KEY}"
  export EXPO_PUBLIC_CHEF_EMAIL="${EXPO_PUBLIC_CHEF_EMAIL:-$CHEF_EMAIL}"
  export EXPO_PUBLIC_CHEF_PASSWORD="${EXPO_PUBLIC_CHEF_PASSWORD:-$CHEF_PASSWORD}"
  export EXPO_PUBLIC_MENU_REMOTE_SYNC="${EXPO_PUBLIC_MENU_REMOTE_SYNC:-on}"
  export EXPO_PUBLIC_MENU_WRITE_ALLOW_OPEN="${EXPO_PUBLIC_MENU_WRITE_ALLOW_OPEN:-on}"
  export EXPO_PUBLIC_MENU_WRITE_TOKEN="${EXPO_PUBLIC_MENU_WRITE_TOKEN:-$MENU_WRITE_TOKEN}"
  export EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL="${EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL:-https://everest-canteen-71e5a.web.app/screen/reset-password}"
  cd android
  ./gradlew :app:assembleRelease \
    -PreactNativeArchitectures=armeabi-v7a,arm64-v8a \
    -Pandroid.enableMinifyInReleaseBuilds=true \
    -Pandroid.enableShrinkResourcesInReleaseBuilds=true
'