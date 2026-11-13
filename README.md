# Everest Canteen (E-Canteen)

## Description

This project allows the user to order food from the canteen where user can able to browse the menu, add items to their cart, place and track orders, and also can able to make payments online.

### Table of Contents

- [Features](#features)

- [Tech Stack](#tech-stack)

- [Pre-requisites](#pre-requisites)

- [Installation](#installation)

- [Secrets Management (Infisical)](#secrets-management-infisical)

- [Usage](#usage)

- [Testing](#testing)

- [Versioning & Releases](#versioning--releases)

- [Contribution](#contribution)

- [Contact](#contact)

## Features

- User can able to sign up and log in securely.

- User can browse the canteen menu with item details.

- User can add items to their cart and manage quantities.

- User can place orders and track their status.

- User can pay for their orders online via Razorpay.

- Users receive order-status notifications (web push via FCM and native Android notifications via notifee).

- Completed orders are automatically cleaned up after 72 hours (Firestore TTL).

- Cancelled orders are automatically cleaned up 15 days after their refund is processed (Firestore TTL). Orders awaiting or retrying a refund are kept.

- Chef can manage menu items, view all orders, and pause/resume canteen service.

## Tech Stack

- **Frontend** — [React Native](https://reactnative.dev) with [Expo](https://expo.dev) ([React Native Web](https://necolas.github.io/react-native-web/) for the web build, [Expo Router](https://docs.expo.dev/router/introduction/) for navigation, [TypeScript](https://www.typescriptlang.org)), supporting Android & Web.
    - **UI & styling** — custom theme (`client/src/theme/`), Fraunces display and Outfit body fonts via [@expo-google-fonts](https://www.npmjs.com/package/@expo-google-fonts), icons via [lucide-react-native](https://lucide.dev) and [@expo/vector-icons](https://docs.expo.dev/guides/icons/).
    - **Local storage** — [@react-native-async-storage/async-storage](https://react-native-async-storage.github.io/async-storage/).

- **Backend** — [Node.js](https://nodejs.org) + [Express](https://expressjs.com) hosted as [Firebase Cloud Functions](https://firebase.google.com/docs/functions), using the [Firebase Admin SDK](https://firebase.google.com/docs/reference/admin/node).

- **Database** — [Cloud Firestore](https://firebase.google.com/docs/firestore) with realtime menu/order sync; native TTL cleans up completed orders after 72 hours and processed cancelled orders after 15 days (specs 013 and 018).

- **Authentication** — [Firebase Authentication](https://firebase.google.com/docs/auth) (email/password sign-up & sign-in, password reset).

- **Notifications** — [Firebase Cloud Messaging](https://firebase.google.com/docs/cloud-messaging) for web push, with a [firebase-messaging-sw.js](https://firebase.google.com/docs/cloud-messaging/js/client) service worker, and [Notifee](https://notifee.app) (`@notifee/react-native`) for native Android notifications.

- **Payments** — [Razorpay](https://razorpay.com) in test mode via [react-native-razorpay](https://www.npmjs.com/package/react-native-razorpay) and [react-native-webview](https://github.com/react-native-webview/react-native-webview).

- **Secrets & environment** — [Infisical](https://infisical.com) CLI for runtime-injected secrets (`infisical run`).


- **Tooling & quality gates** — [TypeScript](https://www.typescriptlang.org), [Jest](https://jestjs.io) + [jest-expo](https://docs.expo.dev/develop/unit-testing/) + [Supertest](https://github.com/ladjs/supertest), [ESLint](https://eslint.org) + [typescript-eslint](https://typescript-eslint.io), [Prettier](https://prettier.io), [concurrently](https://www.npmjs.com/package/concurrently), [expo-doctor](https://docs.expo.dev/doctors/).

## Pre-requisites

1. Install Android Studio for running the application in android platform. [click here to download](https://developer.android.com/studio)

2. Install JDK and set the path. [Click here for setup info](https://reactnative.dev/docs/set-up-your-environment)

## Installation

1.  Clone the repository

        git clone https://github.com/ChaithuRongali630/everest-canteen-app.git

2.  Navigate to the project directory

        cd everest-canteen-app

3.  Install all dependencies for both apps with a single install (Node.js 22+ required)

        npm ci

## Secrets Management (Infisical)

Secrets (API keys, Firebase credentials, etc.) are managed with [Infisical](https://infisical.com) and injected into the process at runtime. No secret values are ever stored in this repository — the committed `.infisical.json` only tells the CLI which Infisical workspace to pull from.

### One-time setup for new developers

1.  Install the Infisical CLI:

        brew install infisical/get-cli/infisical

    or via npm:

        npm install -g @infisical/cli

2.  Get project access: ask the project admin to invite your email to the Infisical project (dashboard → Project Settings → Members).

3.  Log in — this opens a browser and links the CLI to **your own** Infisical account:

        infisical login

4.  Link your local clone to the project workspace. This is usually not needed because `.infisical.json` is already committed; only run this if that file is missing:

        infisical init

### Running the app with secrets

From the repository root, prefix any command with `infisical run`. Secrets are fetched from the selected environment and injected as environment variables at runtime:

        infisical run --env=dev -- npm run dev           # client + server together
        infisical run --env=dev -- npm run dev:server    # server only

Notes:

- `--env=dev` selects the `dev` environment in the Infisical dashboard.
- Secrets live only in memory during execution — they are never written to disk or git.
- To add or change a secret, update it in the Infisical dashboard (or `infisical secrets set KEY=value --env=dev`), not in local `.env` files.
- Never commit real credentials. Use `server/.env.example` as a reference for which variables exist.

#### Chef write guard (menu & canteen status mutations)

Mutating menu/canteen-status API calls are gated by `MENU_WRITE_TOKEN`
(`x-menu-write-token` header; client twin: `EXPO_PUBLIC_MENU_WRITE_TOKEN`).
When no token is configured the guard **fails closed** — local development
must set `MENU_WRITE_ALLOW_OPEN=on` in the Infisical `dev` environment to
keep chef edits demoable:

        infisical secrets set MENU_WRITE_ALLOW_OPEN=on --env=dev

Deployed environments must instead set a strong `MENU_WRITE_TOKEN`.

#### Payments, menu images & notifications

- **Payments:** online payments use Razorpay in **test mode** — server secrets
  are injected from Infisical (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`; see
  `server/.env.example`). Never commit real credentials.
- **Menu images:** every item photo lives in Firebase Cloud Storage under
  `menu-items/<item-id>.<jpg|png|webp>`, and `imageUrl` holds its public
  `https://firebasestorage.googleapis.com/...` URL. The 59 seed photos were
  migrated out of the repository by spec 017; `imageUrl` must therefore be an
  `http(s)` URL.
- **Notifications:** order-status notifications use Firebase Cloud Messaging —
  a web service worker (`client/public/firebase-messaging-sw-v3.js`) and native
  Android notifications via `notifee`.

## Usage

### Client (React Native + Expo — Android & Web)

All client commands run from the `client/` folder:

        cd client
        npx expo start

1. To run the application on an Android device/emulator use `npx expo start --android` (or press `a` in the running terminal)

    **Note:** Make sure that virtual device is started in android studio before running in android platform.

2. To run the application for web use `npx expo start --web` (or press `w` in the running terminal)

### Server (Firebase Cloud Functions + Express)

Build and start the API locally:

        npm run build:server
        node server/dist/local.js

The status endpoint is then available at `http://localhost:3000/api/status` (override the port via the `PORT` environment variable). See `server/.env.example` for configuration placeholders — never commit real secrets.

For deployment, the Express app is exported as the Cloud Function `api` in `server/src/functions.ts`, wired through the root `firebase.json`.

## Testing

Jest runs as two projects from the repository root:

        npm run test:client   # client tests (jest-expo)
        npm run test:server   # server tests (node environment)

Other quality gates:

        npm run typecheck          # client TypeScript
        npm run typecheck:server   # server TypeScript
        npm run lint:client        # eslint client/
        npm run lint:server        # eslint server/
        npm run format:check:client
        npm run format:check:server

## Operational scripts

Run from the repository root:

    npm run ttl:enable:dev   # activate Firestore TTL on orders + backfill legacy done and processed cancelled orders
    npm run seed:menu        # seed the menu from server/scripts/menu-items.json
    npm run menu:export-seed # regenerate menu-items.json from the live menu
    npm run menu:images:migrate       # upload the seed photos to Cloud Storage + backfill imageUrl (spec 017)
    npm run menu:images:migrate:dev   # same, with credentials from the Infisical dev env
    npm run dev:proxy        # local API proxy for development
    npm run version:check    # fail if client/server package versions drift from root
    npm run version:sync     # propagate the root version to client/server packages

## Versioning & Releases

The root `package.json` `version` is the single source of truth (Semantic
`Major.Minor.Patch`). Everything else is derived:

- `client/app.config.ts` reads it and computes `expo.version` plus
  `android.versionCode` (`major*1_000_000 + minor*10_000 + patch`).
- `scripts/sync-version.mjs` (run automatically on `npm version` via the `version`
  lifecycle script) copies it into `client/package.json` and `server/package.json`.
- The web build writes `client/dist/version.json` with `{ version, gitSha, builtAt }`
  so any deployed link can identify its build.

Cut a release from a clean tree:

    npm run release                 # patch bump + deploy + tag
    npm run release -- --minor      # minor bump
    npm run release -- --major      # major bump

`release` bumps the version, deploys the web build to a 30-day Firebase Hosting
preview channel named `v<major>-<minor>-<patch>`, promotes that exact snapshot to
`live`, and prints the shareable preview link. Related helpers:

    npm run releases:versions   # list every version Hosting still retains
    npm run releases:list       # list active preview channels and their URLs
    npm run release:open -- <channel>   # open a channel link
    npm run release:preview -- <channel> --expires 30d   # channel only, no live promote

Version IDs live in **Firebase Hosting itself** — nothing is recorded in the
repository. `releases:versions` reads them from the Hosting API. The Firebase
console "Hash" for a release is the last 6 characters of its full VERSION_ID.

**View a previous version without touching live** (view-only preview links):

    npm run release:link -- 5a2001               # console "Hash" of the version
    npm run release:link -- @a947ba209f5a2001    # full Hosting VERSION_ID

The script copies the exact saved snapshot to a preview channel `link-<slug>`
(expires in 30 days). Run it again after expiry to get a fresh link. The live
site is never modified. To find an older version, use the Firebase console
Hosting dashboard or `npm run releases:versions`.

Android versioning rides along: `scripts/build-apk.sh` and
`scripts/build-android.sh` run `expo prebuild -p android` before Gradle so the
generated `versionName`/`versionCode` match the current version.

`menu:images:migrate` is one-time and idempotent. Add `-- --dry-run` to report
without writing, or `-- --print-urls` to print the derived Storage URLs
without touching Storage.


## Contribution

1. Fork the repository.

2. Create a new branch (git checkout -b feature-branch).

3. Make your changes and commit them (git commit -m "Add new feature").

4. push to the branch (git push origin feature-branch).

5. Create a pull request.

## Contact

For any issues or inquires, contact [ChaithuRongali630.](https://github.com/ChaithuRongali630)
