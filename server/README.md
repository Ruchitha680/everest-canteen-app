# Everest Canteen Server

## Description

The backend API for the Everest Canteen (E-Canteen) app — a Node.js + TypeScript + Express application hosted on Firebase Cloud Functions. It serves the client with authentication, menu, cart, order, payment, and ticket functionality, backed by Cloud Firestore.

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Environment (Infisical)](#environment-infisical)
- [Usage](#usage)
- [API Overview](#api-overview)
- [Testing](#testing)
- [Contact](#contact)

## Features

- Authentication support (sign-up/sign-in, email verification, password reset, role-based access for User/Chef, single active session).
- Menu management: list items, create, update (patch), delete, and seed data.
- Orders: place, list, and update status (confirmed / delivered); completed orders auto-clean after 72 hours via Firestore TTL.
- Payments: Razorpay order creation and verification (test mode).
- Tickets: raise, list, update status, and notify on raise/resolve.
- Canteen service status (`open` / `paused`) for chefs.

## Tech Stack

- [Node.js](https://nodejs.org) + [Express](https://expressjs.com) (v5) with [TypeScript](https://www.typescriptlang.org).
- Deployed as [Firebase Cloud Functions](https://firebase.google.com/docs/functions) via the [Firebase Admin SDK](https://firebase.google.com/docs/reference/admin/node).
- Data in [Cloud Firestore](https://firebase.google.com/docs/firestore).
- Payments via [Razorpay](https://razorpay.com).
- Tests with [Jest](https://jestjs.io) + [Supertest](https://github.com/ladjs/supertest).

## Prerequisites

1. Node.js 22+ (the repository is a single npm workspace installed from the root).

## Setup

Install dependencies from the repository root:

    cd everest-canteen-app
    npm ci

## Environment (Infisical)

Secrets are injected at runtime via [Infisical](https://infisical.com), including `FIREBASE_SERVICE_ACCOUNT`, Razorpay keys, and menu-write tokens. See the root `README.md` for CLI setup and `server/.env.example` for the configuration placeholders — never commit real values.

## Usage

Build and run the API locally:

    npm run build:server
    node server/dist/local.js

The status endpoint is then available at `http://localhost:3000/api/status` (override the port via `PORT`).

Run the server with secrets from the repository root:

    npm run dev:server   # builds, then starts with Infisical dev env

For deployment, the Express app is exported as the Cloud Function `api` in `src/functions.ts`, wired through the root `firebase.json` (`npm run deploy`).

## API Overview

- `GET /api/status` — service health check.
- `/api/v1/auth/*` — registration status, email/password sign-in, verification, password reset.
- `/api/v1/menu/items` — `GET` (public), `POST` / `PATCH /:id` / `DELETE /:id` (chef-gated).
- `/api/v1/orders*` — create/place orders and update status (chef-gated status updates).
- `/api/v1/payments/order` — create a Razorpay checkout session (test mode).
- `/api/v1/tickets*` — raise, list, and update tickets.
- `/api/v1/canteen/status` — get/update the canteen service status, `open` or `paused` (chef-gated).

## Testing

From the repository root:

    npm run test:server

Other server quality gates:

    npm run typecheck:server   # server TypeScript
    npm run lint:server        # eslint server/
    npm run format:check:server

## Contact

For any issues or inquiries, contact [ChaithuRongali630](https://github.com/ChaithuRongali630).