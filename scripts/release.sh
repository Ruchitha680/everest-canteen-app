#!/bin/sh
# Cuts a release: bumps the version, tags it, deploys the web build to a
# 30-day preview channel, promotes that exact build to live, and prints the
# shareable link. Requires a clean git tree and Infisical access (the web
# build runs through scripts/build-web.sh via the hosting predeploy hook).
#
# Usage:
#   sh scripts/release.sh [--major|--minor|--patch]
#
# The project/site default to the Firebase default site and can be overridden
# with FIREBASE_PROJECT / FIREBASE_SITE.
set -e

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PROJECT="${FIREBASE_PROJECT:-everest-canteen-71e5a}"
SITE="${FIREBASE_SITE:-$PROJECT}"

bump="patch"
for arg in "$@"; do
  case "$arg" in
    --major) bump="major" ;;
    --minor) bump="minor" ;;
    --patch) bump="patch" ;;
  esac
done

if [ -n "$(git status --porcelain)" ]; then
  echo "Working tree has uncommitted changes. Commit or stash before releasing." >&2
  exit 1
fi

echo "==> Bumping $bump version"
npm version "$bump" -m "chore(release): v%s"

version="$(node -p "require('./package.json').version")"
channel="$(node -p "'v' + '$version'.replace(/\./g, '-')")"

echo "==> Deploying snapshot to preview channel $channel (expires in 30d)"
firebase hosting:channel:deploy "$channel" --expires 30d --project "$PROJECT"

channel_info="$(firebase hosting:channel:list --json --project "$PROJECT" | node -e '
  let raw = "";
  process.stdin.on("data", (chunk) => (raw += chunk)).on("end", () => {
    try {
      const channels = JSON.parse(raw).result?.channels ?? [];
      const target = channels.find((channel) =>
        channel.name.endsWith("/channels/" + process.argv[1]),
      );
      if (target) {
        const versionName = target.release?.version?.name ?? "";
        const versionId = versionName.split("/versions/")[1] ?? "";
        process.stdout.write(`${target.url}\n${versionId}`);
      }
    } catch {
      process.exit(0);
    }
  });
' "$channel")"

url="$(printf '%s\n' "$channel_info" | sed -n '1p')"
version_id="$(printf '%s\n' "$channel_info" | sed -n '2p')"

if [ -z "$url" ]; then
  echo "Channel $channel deployed but its URL could not be resolved." >&2
  echo "Look it up with: npm run releases:list" >&2
  exit 1
fi

if [ -z "$version_id" ]; then
  echo "Warning: could not resolve the hosting version ID for this release." >&2
fi

echo "==> Promoting $channel to live"
firebase hosting:clone "$SITE:$channel" "$SITE:live" --project "$PROJECT" >/dev/null

echo ""
echo "Released v$version"
echo "Release link: $url (expires in 30 days)"
echo "Version ID:   $version_id"
echo "Live site:    https://${SITE}.web.app"
