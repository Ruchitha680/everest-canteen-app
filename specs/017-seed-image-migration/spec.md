# Feature Specification: Seed Image Migration to Cloud Storage

**Feature Branch**: `feature/seed-image-migration`

**Created**: 2026-10-05

**Status**: Draft

**Supersedes**: `specs/016-item-image-upload` — clarifications session 2026-10-01, question 5
("What happens to the 59 existing bundled seed images? → They stay exactly as they are.") and
requirements FR-010 / SC-004. Those two requirements are **withdrawn**; every other requirement of
016 remains in force. Rationale is recorded under *Superseded decision* below.

**Input**: User description:

> Transfer all bundled seed images to Firestore Storage and remove all images from the codebase.

## Superseded decision

016 deliberately kept two image sources alive: repo-bundled `/images/food/<id>.jpg` paths for the
59 seed items, and Cloud Storage URLs for chef uploads. That decision produced three costs that
were accepted at the time and are no longer worth paying:

- **8.4 MB of binaries in git.** Each of the 59 images exists twice, byte-identical —
  `client/assets/images/food/` for the Android bundle and `client/public/images/food/` for web.
- **A dead duplicate in every web deploy.** `foodImageAssets.ts` is imported unconditionally, so
  Metro emits a content-hashed second copy under `client/dist/assets/assets/images/food/` even for
  `--platform web`, where `FoodImage` never consults it. Roughly 4.2 MB shipped and cached for
  nothing.
- **Two code paths to keep correct.** `FoodImage.tsx` carried a three-way resolution branch
  (bundled require-id / origin-prefixed path / absolute URL) and three separate allow-lists had to
  admit `/images/`.

## Clarifications

### Session 2026-10-05

- Q: Where do the migrated images live in Cloud Storage? → A: **The existing `menu-items/<id>.jpg`
  prefix.** Not a new `menu-seed-items/` prefix and not a nested `menu-items/seed/` path. Reusing
  the prefix means `storage.rules`, `objectPathFromUrl`, and the chef replace/remove flow all keep
  working untouched, and a migrated seed photo becomes a normal chef-owned photo. It also means a
  chef replacing a migrated photo overwrites the same object rather than stranding it, which is the
  documented intent of keying the path by item id.
- Q: What should `menuData.ts` hold for a seed item's `imageUrl` once the files are gone? → A:
  **Hardcode the 59 Storage URLs.** Setting `imageUrl` to `null` and relying on Firestore would
  leave first-run and offline users looking at the `SkeletonImage` "missing" placeholder, because
  `MenuDataContext.tsx:113` replaces the item array wholesale and has no field-level fallback to
  re-apply a bundled path.
- Q: What happens to the `/images/` prefix that three places allow-list? → A: **Remove it
  entirely.** `assertStorableImageUrl` (`server/src/services/menuService.ts:73`) becomes
  https-only, the AsyncStorage cache sanitiser (`client/src/features/menu/services/menuStorage.ts:60`)
  drops its `/images/` branch, and `FoodImage`'s bundled-asset branch is deleted. Legacy tolerance
  is not worth keeping: the Firestore backfill and the cache-key bump ship together with this
  change, so no live data should still contain a `/images/` path by the time the allow-lists are
  gone.
- Q: How is the per-device AsyncStorage menu cache handled? → A: **Bump the key version**
  (`menu.items.v1` → `menu.items.v2`). A returning user's cached array holds `/images/food/...`
  paths that no longer resolve. `MenuDataContext` would usually overwrite them with the remote array
  on boot, but `dirtyRef` can block that overwrite, so a user who opens the app while offline would
  otherwise see placeholders until the cache expired naturally.

## Requirements

### Functional

- **FR-001**: A migration script must upload every one of the 59 bundled seed images to Cloud
  Storage at `menu-items/<item-id>.jpg`.
- **FR-002**: Each object must be written with the same contract the chef upload path uses —
  `resumable: false` and metadata `{ contentType: 'image/jpeg', cacheControl:
  'public,max-age=31536000,immutable' }` — so a migrated object is byte-for-byte equivalent to one
  a chef uploaded, including cache behaviour.
- **FR-003**: After each successful upload the script must persist the public Storage URL to that
  item's `imageUrl` in Firestore, in the `canteen` database's `menuItems` collection, so realtime
  and SSE subscribers observe the change.
- **FR-004**: The script must be idempotent and safe to re-run. A re-run over already-migrated
  items must overwrite the object at the same path and rewrite the same URL without erroring.
- **FR-005**: The script must report a per-item outcome summary and exit non-zero if any item
  failed, so a partial migration is never mistaken for a complete one.
- **FR-006**: The 59 image binaries must be deleted from the repository — both
  `client/assets/images/food/` and `client/public/images/food/` — along with the
  `foodImageAssets` require map. `client/assets/images/` itself must survive; `app.json` points the
  app `icon`, `splash.image`, and `adaptiveIcon.foregroundImage` at files in that folder.
- **FR-007**: `menuData.ts` must supply each seed item's `imageUrl` as an absolute Storage URL
  generated from the configured bucket, so the client keeps working before its first successful
  remote sync.
- **FR-008**: `imageUrl` supplied to the server must be an `http(s)` URL only. A `/images/...`
  bundled path is no longer a storable value.
- **FR-009**: `FoodImage` must resolve an `imageUrl` as an absolute URL with no bundled-asset
  lookup and no origin prefixing.

### Non-functional

- **NFR-001**: The repository must shed 118 tracked image files and ~8.4 MB.
- **NFR-002**: A web build must no longer emit a `dist/images/food/` copy or a hashed
  `dist/assets/assets/images/food/` copy of any seed image.
- **NFR-003**: The migration must not require a change to `storage.rules`; the existing
  `match /menu-items/{itemId}` single-segment rule already covers the seed slugs.

## Success Criteria

- **SC-001**: `git ls-files 'client/*/images/food/*'` returns nothing.
- **SC-002**: Every one of the 59 seed items resolves to a `firebasestorage.googleapis.com` URL
  that returns 200 with `content-type: image/jpeg`.
- **SC-003**: No `/images/` literal remains in client or server source outside of test fixtures that
  deliberately assert the prefix is now rejected.
- **SC-004**: `npm run test:client`, `npm run test:server`, `npm run typecheck`,
  `npm run typecheck:server`, and both lint/format gates pass.
- **SC-005**: `npm run build:web` produces a `client/dist` with neither `images/food/` nor
  `assets/assets/images/food/`.

## Out of Scope

- Moving the `available` → `isAvailable` field-name mismatch between `server/scripts/seed-menu.mjs`
  and `server/src/services/menuService.ts`. It is a real pre-existing defect (CLI-seeded documents
  surface `isAvailable: undefined` through `stripInternalFields`) but it is unrelated to images and
  deservess its own fix.
- Re-encoding or optimising the seed JPEGs. They are already ≤200 KB and are stored as-is so that
  what a customer sees does not change.
- Changing chef-facing photo dimensions or quality, which remain the 2048px / JPEG-0.9 settings in
  `client/src/features/menu/services/menuImageApi.ts`.