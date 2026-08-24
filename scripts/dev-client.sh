#!/bin/sh
# Client dev server with Infisical secrets mapped to the
# EXPO_PUBLIC_FIREBASE_* names Expo inlines into client bundles.
# Extra arguments are forwarded to `expo start`, e.g.:
#
#   npm run dev:client -- --tunnel
#   PORT=8082 npm run dev:client
set -e

export PORT="${PORT:-8081}"
cd "$(dirname "$0")/../client"

infisical run -- sh -c '
  export EXPO_PUBLIC_FIREBASE_API_KEY="${EXPO_PUBLIC_FIREBASE_API_KEY:-$EXPO_FIREBASE_API_KEY}"
  export EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN="${EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN:-$EXPO_FIREBASE_AUTH_DOMAIN}"
  export EXPO_PUBLIC_FIREBASE_PROJECT_ID="${EXPO_PUBLIC_FIREBASE_PROJECT_ID:-$EXPO_FIREBASE_PROJECT_ID}"
  export EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET="${EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET:-$EXPO_FIREBASE_STORAGE_BUCKET}"
  export EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="${EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:-$EXPO_FIREBASE_MESSAGING_SENDER_ID}"
  export EXPO_PUBLIC_FIREBASE_APP_ID="${EXPO_PUBLIC_FIREBASE_APP_ID:-$EXPO_FIREBASE_APP_ID}"
  exec npx expo start --port "${PORT}" "$@"
' "$@"
