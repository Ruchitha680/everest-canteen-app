# Feature Specification: Menu Item Image Upload (add / replace / remove)

**Feature Branch**: `feature/item-image-upload`

**Created**: 2026-10-01

**Status**: Draft

**Input**: User description:

> Let the chef add an image to a menu item from their local machine, replace an existing
> image, and remove an image. The image must appear on the menu for every customer device.

## Clarifications

### Session 2026-10-01

- Q: Where should the uploaded image be stored? → A: **Firebase Storage**, uploaded through the
  server (a new `POST /api/v1/menu/items/:id/image` endpoint), not directly from the client.
- Q: How is the stored image served to the app? → A: **Public-read bucket.** `storage.rules` allows
  reads on `menu-items/**` and denies all writes; every write goes through the admin SDK, which
  bypasses rules. The server stores the public `https://firebasestorage.googleapis.com/...` URL in
  `imageUrl`, which `<Image>` renders directly — no token plumbing on the client.
- Q: For a brand-new item, the upload needs a server-side id. → A: **Create, then upload.** The
  item is created through the existing JSON `POST /api/v1/menu/items` (it already receives a
  client-side `custom-<uuid>` id), then the image is POSTed to `/menu/items/:id/image`.
- Q: Are images resized before upload? → A: **Yes, on the client.** `expo-image-manipulator`
  downscales to a 1024px max edge at JPEG quality 0.7 before the request, so the Function payload
  stays small. No native image library is added to the server.
- Q: What happens to the 59 existing bundled seed images? → A: **They stay exactly as they are.**
  `/images/food/<id>.jpg` continues to resolve through the existing bundle (Android) / hosting
  path (web). `FoodImage` already routes by URI shape, so bundled and Storage-hosted images
  coexist with no change to rendering.
- Q: Can the chef replace an image on an item that already has one — including a seed item? → A:
  **Yes.** The photo row shows the item's current image; the chef can Replace it or Remove it.
  Removing sets `imageUrl` to `null`, which renders the existing `SkeletonImage` "missing" state.
- Q: When a chef deletes a whole menu item, should its uploaded photo be deleted too? → A: **Yes**,
  best-effort. Deleting the item deletes the Storage object, but only when `imageUrl` resolves to a
  Storage path — bundled `/images/...` items are never touched, and a Storage failure never blocks
  the menu deletion.
- Q: What if the shared remote store is disabled (`EXPO_PUBLIC_MENU_REMOTE_SYNC` off)? → A: The
  photo row is hidden with an explanatory note. There is no server to upload to, and persisting
  images locally would need a second storage story with no web equivalent.

## Scope Boundary

This increment adds **only** the ability to attach a chef-picked photo to a menu item. It
deliberately does **not** add: category images (categories stay emoji-only), profile images
(explicitly forbidden by spec 008), image editing/cropping, multiple images per item, or a
storage-admin screen.

Consequence: the 59 bundled seed images are never migrated. Two image sources coexist — bundled
static paths and Storage URLs — which is safe because `FoodImage` already resolves both.

## User Scenarios & Testing *(mandatory)*

### Scenario 1: Chef adds a photo to a new item *(primary)*

**Given** the chef is signed in and the shared store is reachable
**When** the chef taps **Add new item**, picks a photo, fills the form, and saves
**Then** the item is created as today, the photo is uploaded afterwards, and the menu shows the
photo on every device.

### Scenario 2: Chef replaces an existing photo

**Given** an item already shows a photo (bundled or uploaded)
**When** the chef opens Edit, taps **Replace**, picks a new photo, and saves
**Then** the item shows the new photo; the previous image stops being referenced.

### Scenario 3: Chef removes a photo

**Given** an item shows a photo
**When** the chef opens Edit, taps **Remove**, and saves
**Then** the item shows the missing-image placeholder everywhere.

### Scenario 4: Rejected uploads

**Given** the chef picks a non-image file, or an image larger than the limit
**When** the upload is attempted
**Then** the chef sees an error, the item keeps its previous image, and no partial write occurs.

### Scenario 5: Deleting an item removes its uploaded photo

**Given** an item with an uploaded photo
**When** the chef deletes the item
**Then** the item is removed and its Storage object is deleted; a bundled seed image is untouched.

## Functional Requirements

- **FR-001**: The chef MUST be able to pick an image from the device gallery or, on Web, a file
  dialog.
- **FR-002**: The picked image MUST be downscaled and compressed on the client before upload.
- **FR-003**: The chef MUST be able to add, replace, and remove an item's image from the item
  form.
- **FR-004**: A newly chosen image MUST preview immediately, before the item is saved.
- **FR-005**: The upload endpoint MUST be protected by the same auth + chef authority as every
  other menu mutation.
- **FR-006**: The server MUST reject non-image content types and images over 1 MB with
  `400 VALIDATION`.
- **FR-007**: The server MUST reject an upload for an unknown item id with `404 NOT_FOUND`.
- **FR-008**: On successful upload the server MUST write the public download URL into `imageUrl`
  and emit the existing menu-change event so all clients update.
- **FR-009**: Deleting a menu item MUST delete its uploaded photo when `imageUrl` resolves to a
  Storage path, and MUST NOT fail the deletion if that cleanup errors.
- **FR-010**: The 59 existing bundled images MUST continue to render unchanged on Android and Web.
- **FR-011**: Existing behaviour for every field other than the image MUST be unchanged.

## Success Criteria

- **SC-001**: A chef can add, replace, and remove an item photo on Android and Web.
- **SC-002**: A photo added by the chef appears on a second device without a manual refresh.
- **SC-003**: Oversized and non-image uploads fail with a visible error and change nothing.
- **SC-004**: All 59 seed items still render their bundled photos on both platforms.
- **SC-005**: No new test failures in the existing menu, cart, or order suites.
