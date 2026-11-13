# Tasks: Seed Image Migration to Cloud Storage

**Spec**: `specs/017-seed-image-migration/spec.md`
**Plan**: `specs/017-seed-image-migration/plan.md`

Ordered so each step leaves the app working. Phase 1 is additive; Phase 3 and 4 ship together.

## Phase 1 — Migration script (additive)

- [x] T001 `scripts/migrate-seed-images.mjs` — shebang + docblock header, self-contained
      `ensureApp()` admin bootstrap, `✔`/`⚠`/`✖` output, `process.exitCode = 1`.
- [x] T002 Read sources from `client/assets/images/food/` (canonical; the `public/` copy is
      byte-identical). Falls back to git history — `git rev-list -1 HEAD -- <path>` — because the
      migration deletes the very files it reads, so a fresh checkout has no copy on disk.
- [x] T003 Upload each image to `menu-items/<id>.jpg` with `resumable: false` and metadata
      `{ contentType: 'image/jpeg', cacheControl: 'public,max-age=31536000,immutable' }`,
      mirroring `server/src/services/menuImageService.ts:156-162`.
- [x] T004 Patch Firestore `canteen/menuItems/<id>` with the public URL via `updateMenuItem(id,
      { imageUrl })` so `updatedAt` and the change event fire. Do **not** reuse the skip-if-exists
      guard at `server/src/services/menuService.ts:415-419`.
- [x] T005 Idempotent re-run: overwrite the object at the same path, rewrite the same URL, no error.
- [x] T006 Per-item outcome summary; exit non-zero if any item failed (FR-005).
- [x] T007 Emit the `FOOD_IMAGES` table from the same `publicUrlFor` logic the server uses, and
      write it into `menuData.ts`. The bucket name is read from `FIREBASE_STORAGE_BUCKET`, never
      derived from the project id.
- [x] T008 `--dry-run` flag that resolves and reports without uploading or writing. Verified: reports
      59 items, 0 failed, exit 0; missing bucket exits 1.
- [x] T009 `package.json`: `menu:images:migrate` + `menu:images:migrate:dev` (the `:dev` twin
      wraps with `infisical run --env=dev --`).
- [x] T010 `README.md` — register the scripts under "Operational scripts".

## Phase 2 — Client URL table

- [x] T011 `client/src/features/menu/data/menuData.ts` — `FOOD_IMAGES` values become absolute
      Storage URLs; `item()` at line 98 reads the constant directly (FR-007).

## Phase 3 — Remove the binaries (FR-006, NFR-001)

- [x] T012 Delete `client/src/features/menu/data/foodImageAssets.ts`.
- [x] T013 Delete `client/assets/images/food/` (59 files). Kept `client/assets/images/` — `app.json`
      references `icon.png`, `e-canteen-logo.png`, `icon-foreground.png` in that folder. Asserted by
      the `bundled seed image directories` suite in `seedImages.contract.test.ts`.
- [x] T014 Delete `client/public/images/food/` (59 files).
- [x] T015 `client/src/features/menu/components/FoodImage/FoodImage.tsx` — remove the
      `foodImageAssets` import, `resolveLocalAsset`, `FALLBACK_ORIGIN`, and origin prefixing;
      `source` collapses to `{ uri }` (FR-009).
- [x] T016 `client/src/features/menu/services/menuStorage.ts` — drop the `|\/images\/` branch from
      the cache sanitiser and bump `MENU_ITEMS_STORAGE_KEY` to `menu.items.v2`.

## Phase 4 — Server validation

- [x] T017 `server/src/services/menuService.ts` — `assertStorableImageUrl` requires `https?://`
      only; update the message and doc comment (FR-008).
- [x] T018 `server/src/services/menuImageService.ts` — refresh the `objectPathFromUrl` comment at
      lines 56-60, which describes bundled paths as the counter-case.
- [x] T019 Confirm `storage.rules` needs no change (NFR-003) — seed slugs are single segments.

## Phase 5 — Tests

- [x] T020 `server/src/seedImages.contract.test.ts` — 9 cases pinning that the committed URL table
      agrees with `publicUrlFor`/`storageObjectPathFor`, that all 59 are Storage URLs on one bucket,
      and that both image directories are gone. **Superseded the originally-planned
      `scripts/migrate-seed-images.test.ts`:** both jest projects are root-scoped to `client/` and
      `server/`, so there is no place a `scripts/` test would run, and adding a third project for a
      one-shot script was not worth it. The drift guard covers the invariant the mock-based test
      would have protected — that the hand-committed table matches the server's generator.
- [x] T021 Server: `assertStorableImageUrl` now rejects `/images/...`, covered by
      `menu.contract.test.ts` ("rejects a former bundled image path") and `menuService.test.ts`.
- [x] T022 Server fixtures — update `/images/food/...` literals in `menu.contract.test.ts` (126,
      135, 268), `menuImages.contract.test.ts` (118, 229, 282), `menuImageService.test.ts` (31),
      `menuController.imageCleanup.test.ts` (43).
- [x] T023 Repoint the three "never touches a bundled seed image" tests at a non-Storage URL so
      they keep testing the real invariant: a delete never reaches outside `menu-items/`.
- [x] T024 Client fixtures — `menuStorage.test.ts` (45), `menuStorage.native.test.ts` (60),
      `ItemFormModal.test.tsx` (36, 908, 1013, 1021, 1035, 1050), `chefUserSync.test.tsx` (25).
- [x] T025 Add a coverage assertion that all 59 seed items resolve to an `https://` URL (SC-003).

## Phase 6 — Docs & verification

- [x] T026 `README.md` (140-143) and `client/README.md` (67) — replace the dual-directory
      description with the single Storage source.
- [x] T027 Gates: `test:server` 1125 pass, `typecheck:server`, `lint:client`, `lint:server`,
      `format:check:client`, `format:check:server` all clean. `test:client` has 3 failures and
      `typecheck` has 2 errors, **all in the pre-existing in-flight `removeImage` work** (T031).
- [x] T028 `expo export --platform web` and `--platform android`; confirmed `client/dist/images/`
      and `client/dist/assets/assets/images/food/` are absent, zero `.jpg` in `dist`, and the
      android bundle no longer lists any food asset (SC-005, NFR-002).
- [x] T029 All 118 paths report as deleted in the worktree; they leave the index on commit.
- [x] T030 Run `npm run menu:images:migrate:dev` against the live dev project — **deliberate,
      one-way action on real data; requires explicit approval.** Then spot-check that a migrated
      URL returns 200 with `content-type: image/jpeg` (SC-002).

      Ran against dev on approval: **59 uploaded, 59 backfilled, 0 failed.** Independently
      re-verified outside the script — all 59 committed URLs return HTTP 200 with real image
      bytes; all 59 seed docs in the `canteen` database hold the exact Storage URL; 0 docs
      anywhere still reference `/images/...`.

## Not mine — pre-existing failures

- [ ] T031 `removeImage` (photo removal, part of the uncommitted 016 work). `ItemDraft` has no such
      field, so 3 client tests fail (`MenuDataContext.test.tsx` ×2, `ItemFormModal.test.tsx` ×1)
      and `typecheck` reports 2 errors at `MenuDataContext.test.tsx:1033,1048`. Untouched by this
      migration; reproducing it needs `removeImage?: boolean` on `ItemDraft` plus a DELETE call in
      `saveItem`.

## Out of Scope

- [ ] The `available` → `isAvailable` mismatch between `server/scripts/seed-menu.mjs` and
      `server/src/services/menuService.ts:206`. Pre-existing, unrelated, deserves its own fix.