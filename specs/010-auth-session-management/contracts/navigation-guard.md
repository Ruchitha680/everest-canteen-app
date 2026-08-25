# Contract: AuthGuard (protected-route wrapper)

Feature: `specs/010-auth-session-management/spec.md` · Date: 2026-08-25
Owner: `client/src/features/auth/components/AuthGuard/AuthGuard.tsx`
Navigation primitive: Expo Router `<Redirect>` (already in use by routes; no new
dependency — FR-011).

## Interface

```tsx
<AuthGuard>{children}</AuthGuard>
```

Props: none besides children. Reads everything from `useSession()`.

## Behavior contract

| Session state | Rendered result |
|---------------|-----------------|
| `isLoading === true` | Renders nothing yet — startup visibility belongs to the root splash route (FR-005); guard simply withholds protected content |
| `!isLoading && !isAuthenticated` | `<Redirect href="/sign-in" />`; destination is NOT remembered (clarification Q4) |
| `!isLoading && isAuthenticated` | `{children}` |

Guarantees:

1. Protected content can never mount while unauthenticated or while loading.
2. A reactive transition to unauthenticated mid-use re-renders the redirect without
   app restart.
3. Idempotent: repeated renders in the same state produce no duplicate navigations.
4. Role-param mismatch handling stays OUTSIDE the guard (existing route logic keeps
   redirecting to `/menu?role=<sessionRole>` as today).

## Applied routes

Wrapped by: `app/menu.tsx`, `app/orders.tsx`, `app/tickets.tsx`, `app/profile.tsx`.

Explicitly NOT wrapped (FR-010): `app/sign-in.tsx`, `app/screen/verify.tsx`,
`app/screen/reset-password.tsx`, `app/forgot-password.tsx`,
`app/(auth)/complete-profile.tsx`, root splash `app/index.tsx`.

## Testing surface

Behavior tests (RED first): loading → nothing; signed-out → redirect rendered;
authenticated → children; transition signed-out→authenticated and reverse without
remount errors.
