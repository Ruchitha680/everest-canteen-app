#!/bin/sh
# Deploys the Cloud Functions backend with runtime env vars pulled live from
# Infisical. The three defineSecret() secrets (CHEF_EMAIL, RAZORPAY_KEY_ID,
# RAZORPAY_KEY_SECRET) are assumed to exist in Secret Manager already — the
# deploy reuses the versions the functions reference.
# server/.env is regenerated from Infisical, is gitignored, and is removed
# after deploy to keep secrets in memory only.
# Usage: sh scripts/deploy-functions.sh [infisical-env]   (default: dev)
set -e

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV="${1:-dev}"
cd "$ROOT"

echo "==> Pulling runtime env vars from Infisical env \"${ENV}\""
infisical run --env="$ENV" -- node "$ROOT/scripts/write-functions-env.mjs"
trap 'rm -f "$ROOT/server/.env"' EXIT

echo "==> Building server"
npm run build:server

echo "==> Deploying Cloud Functions"
firebase deploy --only functions

echo "==> Done. server/.env removed on exit."