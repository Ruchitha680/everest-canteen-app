# Everest Canteen (E-Canteen)

## Description

This project allows the user to order food from the canteen where user can able to browse the menu, add items to their cart, place and track orders, and also can able to make payments online.

### Table of Contents

- [Features](#features)

- [Tech Stack](#tech-stack)

- [Pre-requisites](#pre-requisites)

- [Installation](#installation)

- [Usage](#usage)

- [Testing](#testing)

- [Contribution](#contribution)

- [Contact](#contact)

## Features

- User can able to sign up and log in securely.

- User can browse the canteen menu with item details.

- User can add items to their cart and manage quantities.

- User can place orders and track their status.

- Admin can manage menu items and view all orders.

## Tech Stack

1. Firebase cloud functions(Backend)

2. React Native with Expo and TypeScript (Client)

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

## Project Structure

```
client/                  # React Native + Expo app (Android & Web only)
├── app/                 # Route definitions only (Expo Router)
└── src/
    ├── components/      # Reusable UI components
    ├── constants/       # Centralized user-facing strings
    └── theme/           # Shared colors / spacing / typography

server/                  # Firebase Cloud Functions backend (Express)
└── src/
    ├── controllers/     # HTTP request/response handling
    ├── routes/          # Endpoint definitions
    ├── services/        # Business logic
    ├── middleware/      # Error handling, validation, auth
    ├── models/          # Data models (added with first entity)
    ├── types/           # Shared backend types
    ├── config/          # Environment configuration
    └── utils/           # Shared utilities
```


## Contribution

1. Fork the repository.

2. Create a new branch (git checkout -b feature-branch).

3. Make your changes and commit them (git commit -m "Add new feature").

4. push to the branch (git push origin feature-branch).

5. Create a pull request.

## Contact

For any issues or inquires, contact [ChaithuRongali630.](https://github.com/ChaithuRongali630)
