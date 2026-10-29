# Implementation Plan: Seed Image Migration to Cloud Storage

**Spec**: `specs/017-seed-image-migration/spec.md`
**Created**: 2026-10-05

## Approach

Four independent seams, done in an order where each step leaves the app working:

1. **Generate** the 59 Storage URLs from the real bucket and write them into `menuData.ts`. This is
   additive — the bundled files are still present, nothing renders differently yet.
2. **Upload** the images and backfill Firestore, using a new idempotent script.
3. **Delete** the binaries and the code that reached for them. From this point every `imageUrl` in
   the system is an absolute URL, which is what lets step 4 tighten validation.
4. **Tighten** the three `/images/` allow-lists, once nothing can still produce such a path.

Steps 3 and 4 must ship together. Deleting the binaries while `assertStorableImageUrl` still
admits `/images/` is harmless, but deleting them while client caches still hold `/images/` values is
not — hence the cache-key bump in step 3.

## Why the URL table is generated, not hand-written

The bucket name comes from `FIREBASE_STORAGE_BUCKET` at runtime
(`server/src/config/firebase.ts:96`). It is deliberately never derived from the project id — there
is a test asserting exactly that (`firebase.storage.test.ts`, *"never guesses a bucket name from the
project id"*) — because the correct default suffix differs between `.firebasestorage.app` and
`.appspot.com` depending on when the project was created.

So a hand-written table in `menuData.ts` would bake in a bucket name that a future env change
silently invalidates for every seed item at once. Instead `scripts/migrate-seed-images.mjs` emits
the table from the same `publicUrlFor` logic the server uses, and the values are committed. The
committed values are the deliverable; the script is how they were produced and how they are
refreshed if the bucket ever changes.

## Contracts replicated from the chef upload path

The migration writes objects through the admin SDK, not through the HTTP endpoint, but it must be
indistinguishable from what `uploadMenuItemImage` produces (`server/src/services/menuImageService.ts:156-162`):

| Property | Value |
|---|---|
| Path | `menu-items/<item-id>.jpg` |
| Payload | file buffer, single-shot |
| `resumable` | `false` |
| `metadata.contentType` | `image/jpeg` |
| `metadata.cacheControl` | `public,max-age=31536000,immutable` |
| Firestore write | `imageUrl` = public URL, with `updatedAt` bumped and the change event emitted |

The `cacheControl` header is part of `metadata`, not a top-level save option — the comment at
`menuImageService.ts:152` records that this is easy to get wrong.

`immutable` is correct here for the same reason it is correct for chef uploads: the path is keyed by
item id, so replacing a photo overwrites the object instead of minting a new URL.

## Firestore backfill is mandatory, not optional

`seedMenuItems` skips any id that already exists (`server/src/services/menuService.ts:415-419`) and
is gated by a per-device AsyncStorage flag (`menuStorage.ts:184-201`). Re-pushing the seed therefore
updates nothing. On top of that, `server/scripts/seed-menu.mjs` writes only
`{ name, price, available }` and never writes `imageUrl` at all — so a document created purely by
that path has no image field for the client to fall back on.

The migration must patch each document directly. It cannot rely on the seed path in either form.

## Why the script lives in `scripts/`, not `server/scripts/`

`server/src/firestoreDatabaseGuard.test.ts:5-8` walks `server/src` **and** `server/scripts`,
failing the build on any bare `getFirestore()`. Root `scripts/` is not scanned. Placing the script
at the repo root follows the existing precedent (`enable-order-ttl.mjs`, `check-order-cleanup.mjs`)
and avoids a guard trip.

Scripts also never import from `server/src` — a `.mjs` file cannot resolve the TypeScript sources
without `--experimental-strip-types` plus a build. Each existing script hand-rolls its own
`ensureApp()` admin bootstrap, and this one does too.

## Storage rules need no change

`storage.rules:16` matches `match /menu-items/{itemId}`, a single path segment. Every seed slug is a
single segment (`lunch-veg-biryani.jpg`), so migrated objects are publicly readable by the rule as
written. This is the concrete payoff of choosing the flat prefix over `menu-items/seed/<id>.jpg`,
which would have forced the matcher to `{itemId=**}`.

## Files

### Added
- `specs/017-seed-image-migration/{spec,plan,tasks}.md`
- `scripts/migrate-seed-images.mjs` — uploads + backfills + emits the URL table
- `server/src/seedImages.contract.test.ts` — pins the committed table to the server's generator

The script reads the photos from git history, not the worktree. It deletes the files it reads, so a
fresh checkout has nothing on disk to migrate; `git rev-list -1 HEAD -- client/assets/images/food`
still resolves them.

### Deleted
- `client/src/features/menu/data/foodImageAssets.ts` — 59 `require()`s plus its `eslint-disable`
- `client/assets/images/food/` — 59 files
- `client/public/images/food/` — 59 files

### Modified
- `client/src/features/menu/data/menuData.ts` — `FOOD_IMAGES` values become Storage URLs
- `client/src/features/menu/components/FoodImage/FoodImage.tsx` — drop the bundled branch
- `client/src/features/menu/services/menuStorage.ts` — drop `/images/`, bump key to `v2`
- `server/src/services/menuService.ts` — `assertStorableImageUrl` becomes https-only
- `server/src/services/menuImageService.ts` — refresh the stale `objectPathFromUrl` comment
- `package.json` — `menu:images:migrate` + `menu:images:migrate:dev`
- `README.md`, `client/README.md` — replace the dual-directory description

## Verification

Gates: `test:client`, `test:server`, `typecheck`, `typecheck:server`, `lint:client`, `lint:server`,
`format:check:client`, `format:check:server`.

`test:server` (1125), `typecheck:server`, and all four lint/format gates are clean. `test:client`
(3 failures) and `typecheck` (2 errors) fail only on the `removeImage` photo-removal work that was
already uncommitted and incomplete before this change — `ItemDraft` declares no such field, so the
tests reference behaviour that does not exist. It is unrelated to image hosting and was left alone;
see task T031.

Build: `npm run build:web`, then confirm `client/dist/images/` and
`client/dist/assets/assets/images/food/` are both absent (SC-005).

Fixtures to update — 4 client files and 5 server files carry `/images/food/...` literals. Three
server tests ("never touches a bundled seed image", "clears a bundled seed image without touching
the bucket", "leaves a bundled seed image untouched when its item is deleted") describe a case that
can no longer occur; they are repointed at a non-Storage URL to preserve the invariant they were
really testing, which is that a delete never reaches outside the `menu-items/` prefix.

The migration itself writes to the live dev project. It is a one-way action against real data and is
run deliberately, not as part of implementation.