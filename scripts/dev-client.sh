#!/bin/sh
# Client dev server with Infisical secrets mapped to the
# EXPO_PUBLIC_FIREBASE_* names Expo inlines into client bundles.
# Extra arguments are forwarded to `expo start`, e.g.:
#
#   npm run dev:client -- --tunnel
#   PORT=8082 npm run dev:client
set -e

export REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"

export PORT="${PORT:-8081}"

infisical run -- sh -c "
  export EXPO_PUBLIC_API_BASE_URL=\"http://localhost:3000\"
  export EXPO_PUBLIC_FIREBASE_API_KEY=\"\${EXPO_PUBLIC_FIREBASE_API_KEY:-\$EXPO_FIREBASE_API_KEY}\"
  export EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=\"\${EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN:-\$EXPO_FIREBASE_AUTH_DOMAIN}\"
  export EXPO_PUBLIC_FIREBASE_PROJECT_ID=\"\${EXPO_PUBLIC_FIREBASE_PROJECT_ID:-\$EXPO_FIREBASE_PROJECT_ID}\"
  export EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=\"\${EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET:-\$EXPO_FIREBASE_STORAGE_BUCKET}\"
  export EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=\"\${EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:-\$EXPO_FIREBASE_MESSAGING_SENDER_ID}\"
  export EXPO_PUBLIC_FIREBASE_APP_ID=\"\${EXPO_PUBLIC_FIREBASE_APP_ID:-\$EXPO_FIREBASE_APP_ID}\"
  export EXPO_PUBLIC_FIREBASE_VAPID_KEY=\"\${EXPO_PUBLIC_FIREBASE_VAPID_KEY:-\$EXPO_FIREBASE_VAPID_KEY}\"
  export EXPO_PUBLIC_MENU_WRITE_TOKEN=\"\${EXPO_PUBLIC_MENU_WRITE_TOKEN:-\$MENU_WRITE_TOKEN}\"
  export EXPO_PUBLIC_LOGIN_PUBLIC_KEY=\"\${EXPO_PUBLIC_LOGIN_PUBLIC_KEY:-\$LOGIN_PUBLIC_KEY}\"
  cd \"\${REPO_DIR}/client\"
  node \"\${REPO_DIR}/client/scripts/generate-firebase-config.js\"
  exec npx expo start --port \"\$PORT\" \"\$@\"
" "$@"