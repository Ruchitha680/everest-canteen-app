# Everest Canteen Client

## Description

The client for the Everest Canteen (E-Canteen) app — a React Native + Expo application (Android & Web only) where users can browse the canteen menu, add items to their cart, place and track orders, pay online, raise tickets, and receive order notifications. Chefs get a role-based dashboard to manage menu items and orders.

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Environment (Infisical)](#environment-infisical)
- [Usage](#usage)
- [Testing](#testing)
- [Contact](#contact)

## Features

- Sign up and log in securely (email/password), with email verification and password reset.
- Browse the canteen menu with item photos and minimum-quantity rules.
- Add items to the cart, manage quantities, and cart persistence between visits.
- Place orders and pay online via Razorpay (test mode) with a clear success/failed flow.
- Track order status in realtime; get push notifications (web + Android) when orders are placed, confirmed, and delivered.
- Raise tickets and track their lifecycle as a user; manage them as a Chef.
- Profile screen, account deletion, light/dark themes with dynamic sync, responsive layouts.

## Tech Stack

- [React Native](https://reactnative.dev) with [Expo](https://expo.dev) and [React Native Web](https://necolas.github.io/react-native-web/).
- Routing via [Expo Router](https://docs.expo.dev/router/introduction/); language is [TypeScript](https://www.typescriptlang.org).
- Custom theme (`src/theme/`), Fraunces display and Outfit body fonts via [@expo-google-fonts](https://www.npmjs.com/package/@expo-google-fonts), icons via [lucide-react-native](https://lucide.dev) and [@expo/vector-icons](https://docs.expo.dev/guides/icons/).
- Local storage via [@react-native-async-storage/async-storage](https://react-native-async-storage.github.io/async-storage/).
- Backend integration: [Firebase](https://firebase.google.com) (Auth, Firestore, Cloud Messaging) and [Notifee](https://notifee.app) for native notifications.
- Payments via [react-native-razorpay](https://www.npmjs.com/package/react-native-razorpay) and [react-native-webview](https://github.com/react-native-webview/react-native-webview).
- Tests with [Jest](https://jestjs.io) + [jest-expo](https://docs.expo.dev/develop/unit-testing/).

## Prerequisites

1. Node.js 22+ (the repository is a single npm workspace installed from the root).
2. Android Studio + JDK for running on Android (see the [React Native setup guide](https://reactnative.dev/docs/set-up-your-environment)).

## Setup

Dependencies are installed once from the repository root:

    cd everest-canteen-app
    npm ci

## Environment (Infisical)

Secrets are injected at runtime via [Infisical](https://infisical.com) — the app only reads `EXPO_PUBLIC_*` variables. See the root `README.md` for CLI setup, and `client/.env.example` for the variable list (never commit real values).

Run the client with secrets:

    infisical run --env=dev -- npx expo start

## Usage

From the `client/` folder:

    npx expo start

1. Android: `npx expo start --android` (or press `a`) — start a virtual device in Android Studio first.
2. Web: `npx expo start --web` (or press `w`).

Menu item images are fetched from Firebase Cloud Storage: `imageUrl` holds a public `https://firebasestorage.googleapis.com/...` URL. Nothing is bundled in the app, so the 59 seed photos cost no APK or web-bundle size. Items and their `imageUrl`s come from the `menuItems` collection.

## Testing

From the repository root:

    npm run test:client

Other client quality gates:

    npm run typecheck          # client TypeScript
    npm run lint:client        # eslint client/
    npm run format:check:client

## Contact

For any issues or inquiries, contact [ChaithuRongali630](https://github.com/ChaithuRongali630).