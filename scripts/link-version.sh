#!/bin/sh
# Creates a VIEW-ONLY preview link for a previously deployed version.
# The live site is never a target of this script: the snapshot is copied onto
# a preview channel ("link-<slug>") served at its own URL with a 30-day TTL.
#
# Version IDs are resolved from Firebase Hosting itself; nothing is stored in
# the repository.
#
# Usage:
#   sh scripts/link-version.sh @a947ba209f5a2001   full Hosting VERSION_ID
#   sh scripts/link-version.sh 5a2001              console "Hash" (ID suffix)
set -e

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PROJECT="${FIREBASE_PROJECT:-everest-canteen-71e5a}"
SITE="${FIREBASE_SITE:-$PROJECT}"

usage() {
  cat <<'EOF'
Usage: npm run release:link -- <target>

  <target> is a Firebase Hosting version, taken from the console Hosting
  "Releases" table:

    @a947ba209f5a2001   full VERSION_ID
    5a2001              the console "Hash" (last 6 characters of the ID)

Creates (or reuses) a preview channel "link-<slug>" with a 30-day expiry that
serves exactly that snapshot. The live site is never modified.
EOF
}

case "${1:-}" in
  ""|-h|--help)
    usage
    if [ -n "${1:-}" ]; then
      exit 0
    fi
    exit 1
    ;;
esac

# Prints "<url>\n<versionId>\n<ttl>" for a channel, or nothing when absent.
channel_info() {
  firebase hosting:channel:list --json --project "$PROJECT" | node -e '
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
          process.stdout.write(`${target.url}\n${versionId}\n${target.ttl ?? ""}`);
        }
      } catch {
        process.exit(0);
      }
    });
  ' "$1"
}

version_id="$(node "$ROOT/scripts/hosting-versions.mjs" resolve "$1")" || exit 1

slug="link-$(printf '%s' "$version_id" | cut -c1-8)"
if [ "$slug" = "live" ]; then
  echo "Refusing: this script never targets the live channel." >&2
  exit 1
fi

info="$(channel_info "$slug")"
existing_url="$(printf '%s\n' "$info" | sed -n '1p')"
existing_version="$(printf '%s\n' "$info" | sed -n '2p')"

if [ -z "$existing_url" ]; then
  echo "==> Creating preview channel $slug (expires in 30d)"
  firebase hosting:channel:create "$slug" --expires 30d --project "$PROJECT"
  existing_version=""
fi

if [ "$version_id" = "$existing_version" ]; then
  echo "==> Channel $slug already serves this snapshot; reusing it"
else
  echo "==> Copying snapshot to $slug (live untouched)"
  if ! firebase hosting:clone "$SITE@$version_id" "$SITE:$slug" --project "$PROJECT"; then
    echo "" >&2
    echo "Clone failed. This version may no longer exist in Hosting storage." >&2
    echo "List available versions with: npm run releases:versions" >&2
    exit 1
  fi
fi

info="$(channel_info "$slug")"
url="$(printf '%s\n' "$info" | sed -n '1p')"
expires="$(printf '%s\n' "$info" | sed -n '3p')"

if [ -z "$url" ]; then
  echo "Channel $slug exists but its URL could not be resolved." >&2
  echo "Check it with: npm run releases:list" >&2
  exit 1
fi

echo ""
echo "View-only link:  $url"
if [ -n "$expires" ]; then
  echo "Expires:         $expires"
else
  echo "Expires:         up to 30 days (re-run this command to renew)"
fi
echo "Live site:       https://${SITE}.web.app (unchanged)"
