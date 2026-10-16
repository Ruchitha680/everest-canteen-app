#!/bin/sh
# Creates a VIEW-ONLY preview link for a previously deployed version.
# The live site is never a target of this script: the snapshot is copied onto
# a preview channel ("link-<slug>") served at its own URL with a 30-day TTL.
#
# Usage:
#   sh scripts/link-version.sh @a947ba209f5a2001   raw Hosting VERSION_ID
#   sh scripts/link-version.sh 1.0.0               released version (releases.json)
#   sh scripts/link-version.sh b0fcb10d            git short SHA (releases.json)
#
# Raw VERSION_IDs for releases that predate this feature can be copied from the
# Firebase console Hosting dashboard.
set -e

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PROJECT="${FIREBASE_PROJECT:-everest-canteen-71e5a}"
SITE="${FIREBASE_SITE:-$PROJECT}"

usage() {
  cat <<'EOF'
Usage: npm run release:link -- <target>

  <target> can be:
    @a947ba209f5a2001   raw Hosting VERSION_ID (copy it from the Firebase
                        console Hosting dashboard for pre-versioning releases)
    1.0.0               a released version number recorded in releases.json
    b0fcb10d            a git short SHA recorded in releases.json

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

target="$1"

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

version_id=""
entry_version=""
entry_channel=""
slug_hint=""

case "$target" in
  @*)
    version_id="${target#@}"
    # Accept a pasted full resource name too: .../versions/<id> -> <id>
    version_id="${version_id##*/versions/}"
    slug_hint="$(printf '%s' "$version_id" | cut -c1-8)"
    ;;
  *)
    lookup_code=0
    lookup="$(node -e '
      const { readFileSync } = require("node:fs");
      const target = process.argv[1];
      let entries = [];
      try {
        entries = JSON.parse(readFileSync("releases.json", "utf8"));
      } catch {
        process.exit(2);
      }
      const entry =
        entries.find((candidate) => candidate.version === target) ??
        entries.find((candidate) => candidate.gitSha === target) ??
        entries.find(
          (candidate) => candidate.gitSha && candidate.gitSha.startsWith(target),
        );
      if (!entry) {
        process.exit(3);
      }
      process.stdout.write(
        [
          entry.versionId ?? "",
          entry.version ?? "",
          entry.channel ?? "",
        ].join("\n"),
      );
    ' "$target")" || lookup_code=$?

    case "$lookup_code" in
      2)
        echo "No releases.json found (no release made with \"npm run release\" yet)." >&2
        echo "For older releases, copy the VERSION_ID from the Firebase console" >&2
        echo "Hosting dashboard and run:  npm run release:link -- @<versionId>" >&2
        exit 1
        ;;
      3)
        echo "\"$target\" was not found in releases.json." >&2
        echo "For releases made before versioning existed, copy the VERSION_ID from" >&2
        echo "the Firebase console Hosting dashboard and run:" >&2
        echo "  npm run release:link -- @<versionId>" >&2
        exit 1
        ;;
      0) ;;
      *)
        echo "Failed to read releases.json." >&2
        exit 1
        ;;
    esac

    version_id="$(printf '%s\n' "$lookup" | sed -n '1p')"
    entry_version="$(printf '%s\n' "$lookup" | sed -n '2p')"
    entry_channel="$(printf '%s\n' "$lookup" | sed -n '3p')"
    if [ -n "$entry_version" ]; then
      slug_hint="$(printf '%s' "$entry_version" | tr '.' '-')"
    fi
    ;;
esac

if [ -z "$slug_hint" ] && [ -n "$version_id" ]; then
  slug_hint="$(printf '%s' "$version_id" | cut -c1-8)"
fi
if [ -z "$slug_hint" ]; then
  echo "Could not derive a link name from \"$target\"." >&2
  exit 1
fi

slug="link-$slug_hint"
if [ "$slug" = "live" ]; then
  echo "Refusing: this script never targets the live channel." >&2
  exit 1
fi

# Choose the clone source: an exact stored version, or (fallback for ledger
# entries written before versionId capture) a still-alive release channel.
source_ref=""
desired_version=""
if [ -n "$version_id" ]; then
  source_ref="$SITE@$version_id"
  desired_version="$version_id"
elif [ -n "$entry_channel" ]; then
  entry_info="$(channel_info "$entry_channel")"
  entry_url="$(printf '%s\n' "$entry_info" | sed -n '1p')"
  if [ -n "$entry_url" ]; then
    source_ref="$SITE:$entry_channel"
    desired_version="$(printf '%s\n' "$entry_info" | sed -n '2p')"
  fi
fi
if [ -z "$source_ref" ]; then
  echo "No stored version available for \"$target\"." >&2
  echo "Copy the VERSION_ID from the Firebase console Hosting dashboard and run:" >&2
  echo "  npm run release:link -- @<versionId>" >&2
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

if [ -n "$desired_version" ] && [ "$desired_version" = "$existing_version" ]; then
  # The CLI's own "identical versions" short-circuit is bypassed by a resource
  # name format mismatch, and the API rejects re-releasing the active version.
  echo "==> Channel $slug already serves this snapshot; reusing it"
else
  echo "==> Copying snapshot to $slug (live untouched)"
  if ! firebase hosting:clone "$source_ref" "$SITE:$slug" --project "$PROJECT"; then
    echo "" >&2
    echo "Clone failed. This version may no longer exist in Hosting storage." >&2
    echo "Fallback: git checkout <tag> && npm run release:preview -- <channel>" >&2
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
