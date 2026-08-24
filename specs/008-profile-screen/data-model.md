# Data Model: Profile Screen (User / Chef)

**Feature**: [spec.md](./spec.md) | **Date**: 2026-08-24

## Entities

### MemberAccount (Firestore `canteen.users/{uid}`, read-only from client)

Written by the server at registration (`server/src/services/userProfileService.ts`);
consumed here via an email query.

| Field        | Type            | Present | Notes                          |
|--------------|-----------------|---------|--------------------------------|
| uid          | string          | always  | document id                    |
| fullName     | string          | usually | primary username source        |
| email        | string (lower)  | always  | query key; also displayed      |
| phoneNumber  | string (E.164)  | optional| may be absent → placeholder    |
| role         | 'user'          | always  | server currently writes 'user' |
| status       | 'active'        | always  | not displayed                  |
| profileComplete | boolean      | always  | not displayed                  |
| createdAt / updatedAt | Timestamp | always | not displayed           |

Chefs: no member-account document exists. Chef identity derives from
`EXPO_PUBLIC_CHEF_EMAIL`; display name falls back to "Chef".

### NotificationPreference (device-local, AsyncStorage)

| Key                        | Values      | Default   |
|----------------------------|-------------|-----------|
| `profile.notifications.v1` | 'on' / 'off'| 'on'      |

Display-only this iteration; a future settings feature will own writes.
Malformed/missing values resolve to default without throwing.

### ProfileView (feature view model, `features/profile/types.ts`)

```ts
interface ProfileView {
  role: Role;                 // 'user' | 'chef'
  initial: string;            // single uppercase letter, fallback 'U'/'C'
  displayName: string;        // fullName ?? email local-part ?? 'Chef'/'User'
  email: string;              // resolved identity email
  phoneNumber: string | null; // null renders as "Not provided"
  notificationsEnabled: boolean;
}
```

## Derivation Rules

1. **Identity email**: user → `getAuthenticatedEmail()` else
   `peekPendingRegistrationEmail()`; chef → configured chef email.
2. **initial**: first alphabetical character of `displayName`, uppercased;
   ignore non-letters/whitespace; empty → role default ('U'/'C').
3. **displayName**: account `fullName` → else email local-part before `@`
   → else role label ('Chef'/'User').
4. **phoneNumber**: stored value or `null` (placeholder row).
5. **Load failure** (query error/unreachable): `useProfile` exposes
   `{ status: 'error', retry }`; screen shows message + Retry per spec FR-011.

## Load States

`idle → loading → ready | error (--retry--> loading)`
