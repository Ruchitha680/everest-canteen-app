# Implementation Plan: Menu Item Image Upload

**Spec**: `specs/016-item-image-upload/spec.md`
**Branch**: `feature/item-image-upload`

## Approach

The data model, validation, realtime sync, and rendering already carry `imageUrl` end to end. The
only missing piece is a **producer**. So this change adds an upload producer and a form control —
it deliberately does not reshape any existing contract.

Storage is Firebase Storage with a public-read bucket; bytes travel client → Function (multipart)
→ bucket. The Function writes the public URL back into the existing `imageUrl` field and calls the
existing `emitMenuItemsChange()`, so the current SSE / Firestore realtime fan-out delivers the new
image to every client with **zero** new sync code.

## Data Model

No schema change. `imageUrl` remains `string | null` in `server/src/types/menu.ts:7` and
`client/src/features/menu/types.ts:14`.

New in-memory only, never persisted:

- `ItemDraft.imagePreviewUri?: string | null` — local `file://` / `blob:` URI for instant preview.
- `ItemDraft.imageRemoved?: boolean` — chef removed the existing image.

Both are transient. `MenuDataContext` keeps a module-level `pendingImageUploads: Map<itemId, uri>`
that mirrors the local preview into the menu list and is dropped once the upload resolves.

## Contracts

### `POST /api/v1/menu/items/:id/image`

`multipart/form-data`, field `image`. Guarded by `requireAuth` + `requireChef`.

| Status | Code | When |
|---|---|---|
| 200 | — | `{ imageUrl: "https://firebasestorage.googleapis.com/..." }` |
| 400 | `VALIDATION` | missing file, non-image mime, over 1 MB |
| 401 | `UNAUTHORIZED` | missing chef authority |
| 404 | `NOT_FOUND` | unknown item id |

### `DELETE /api/v1/menu/items/:id/image`

Same guards. `200 { imageUrl: null }`. Idempotent — a missing object is not an error.

### Storage object path

`menu-items/<itemId>.<ext>` where `ext` is derived from the validated mime
(`jpeg | png | webp`). Item ids are either `custom-<uuid>` or a seed slug, so the path is safe and
stable. Upload sets `cacheControl: 'public,max-age=31536000,immutable'`.

## Changes

### Config / infra

| File | Change |
|---|---|
| `storage.rules` *(new)* | `allow read: if true` on `menu-items/**`; `allow write: if false` (admin SDK bypasses rules) |
| `firebase.json` | add `"storage": { "rules": "storage.rules" }` |
| `server/package.json` | `multer@^2.4.0` (Express 5 line) + `@types/multer` |
| `client/package.json` | `expo-image-picker`, `expo-image-manipulator`, `expo-file-system` at the SDK 57 line |
| `client/app.json` | `expo-image-picker` plugin with `photosPermission` |
| `.env.example` | `FIREBASE_STORAGE_BUCKET=` (optional; falls back to the project default bucket) |

### Server — `server/src/`

| File | Change |
|---|---|
| `config/firebase.ts` | **new** `getCanteenStorage()` — admin `Storage`, bucket from `FIREBASE_STORAGE_BUCKET` ?? project default, mirroring `getCanteenFirestore()` |
| `middleware/uploadImage.ts` *(new)* | multer `memoryStorage`, `limits: { fileSize: 1 MB, files: 1 }`, `fileFilter` on `image/jpeg \| png \| webp` |
| `services/menuImageService.ts` *(new)* | `uploadMenuItemImage(id, file)` → verify via `getMenuItem` (throws `MenuItemNotFoundError`), save to the bucket, return the public URL. `deleteMenuItemImageByUrl(imageUrl)` → no-op unless the URL resolves to a Storage path; swallows not-found |
| `controllers/menuImageController.ts` *(new)* | `uploadMenuItemImageHandler` / `deleteMenuItemImageHandler`, mirroring `menuController.ts:65-81` (`hasChefAuthority` → `denyUnauthorized`, then `handleDomainError`). Maps multer's `LIMIT_FILE_SIZE` to `400 VALIDATION` |
| `routes/index.ts` | register both routes with `requireAuth, requireChef` |
| `services/menuService.ts` | `deleteMenuItem` gains a best-effort `deleteMenuItemImageByUrl` call after the Firestore delete; wrapped in try/catch so cleanup never fails the delete |

**Unchanged**: `validateCreateRequest` / `validateUpdateRequest` already accept any `imageUrl`
string (`menuService.ts:92-97`, `:145-151`). The upload controller reuses the existing
`updateMenuItem(id, { imageUrl })`, which already calls `emitMenuItemsChange()` at `:322`.

### Client — `client/src/`

| File | Change |
|---|---|
| `features/menu/services/menuImageApi.ts` *(new)* | `pickAndCompressImage()` — picker + manipulator, returns a local URI. `uploadMenuItemImage(id, asset)` — builds `FormData`, platform-branched body, posts **without** a `Content-Type` header so the runtime sets the multipart boundary. Cannot reuse `menuApi.ts:10-26 writeHeaders()`, which hard-codes `application/json` at `:12` |
| `features/menu/components/ItemFormModal/ItemFormModal.tsx` | add `imagePreviewUri` / `imageRemoved` to `ItemDraft` (`:19-26`); photo row above the fields using the existing `FoodImage` component; `submit()` (`:132-162`) emits the new fields |
| `features/menu/components/ItemFormModal/ItemFormModal.styles.ts` | photo row styles from existing theme values |
| `features/menu/context/MenuDataContext.tsx` | `saveItem` (`:196-226`) uploads the image **after** the item exists on the server; keeps the local preview in sync with the returned URL |
| `constants/strings.json` | `menu.itemPhoto*` keys |

**Unchanged and verified**: `FoodImage.tsx:23-42` already returns any non-`/` URI verbatim and
`resolveLocalAsset` returns `null` for them, so `file://`, `blob:` and `https://` all render with
no component change. `menuRealtime.ts:48`, `MenuItemCard`, `useCartLines`, `CartLineRow`,
`menuData.ts`, `foodImageAssets.ts` are untouched.

## Test Strategy (TDD — RED first)

**Server**
- `services/menuImageService.test.ts` — public URL on success; `ValidationError` on a bad mime;
  `ValidationError` on oversize; `MenuItemNotFoundError` on an unknown id; delete no-ops on a
  bundled path; delete tolerates a missing object.
- `controllers/menuImageController.test.ts` — 401 without chef authority, 404 unknown item,
  400 on a missing/oversize file, 200 + `{imageUrl}` on success.
- `services/menuService.test.ts` — extend the existing delete tests: cleanup runs for a Storage URL,
  no-ops for a bundled path, and a cleanup error does not fail the delete.
- `menu.contract.test.ts` — add multipart cases to the existing supertest suite.

**Client**
- `services/menuImageApi.test.ts` — FormData shape per platform; no `Content-Type` header;
  success and error paths.
- `components/ItemFormModal/ItemFormModal.test.tsx` — pick shows a preview, Remove marks it
  removed, Save emits the new draft fields.
- `context/MenuDataContext.test.tsx` — a new item uploads **after** create resolves; an edit
  uploads after the PATCH; a failed upload leaves the item intact.

## Risks

- `expo-image-manipulator` on Web is the least certain piece; fallback is to skip the resize and
  upload picker output directly (the 1 MB guard still applies).
- Web `FormData` needs a real `File`/`Blob`, not RN's `{uri}` shape — `expo-image-picker` supplies
  `asset.file` on Web, but this is the branch most likely to need a tweak.
- Two new native modules mean Android must build through `expo run:android` / EAS, not Expo Go.
