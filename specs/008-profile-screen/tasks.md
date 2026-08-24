# Tasks: Profile Screen (User / Chef)

**Input**: Design documents from `/specs/008-profile-screen/`

**Prerequisites**: plan.md, spec.md, data-model.md

**Tests**: TDD is mandated by the constitution — test tasks precede their
implementation tasks and must fail first (RED) before the code lands (GREEN).

**Organization**: Phases mirror plan.md; story tags reference spec user stories
(US1 = view profile card, US2 = graceful degradation).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Owning user story

---

## Phase 1: Setup (Shared Foundations)

- [X] T001 [P] Add `profile` section to `client/src/constants/strings.json`
      (title, rows: username/email/phone/notification; placeholder "Not
      provided"; error + retry labels; signOut/delete/edit accessibility copy)
- [X] T002 [P] Add profile circle size token to `client/src/theme/dimensions.ts`
      (reuse existing radius/spacing tokens everywhere else)

## Phase 2: Foundational Services (TDD)

- [X] T003 [P] [US1] RED: `client/src/features/profile/services/profileService.test.ts`
      — mock `firebase/firestore`; assert email query on `users`, mapping to
      `ProfileView` (initial derivation incl. whitespace/casing/empty fallback,
      displayName fallback chain, phone passthrough/null), chef identity branch,
      missing-email failure path. Confirm tests fail.
- [X] T004 [P] GREEN: implement `profileService.ts`
      (`resolveIdentityEmail(role)`, `fetchProfileByEmail(email, role)` →
      `ProfileView`) per data-model.md.
- [X] T005 [P] [US2] RED→GREEN: `notificationPreference.ts` +
      `notificationPreference.test.ts` — AsyncStorage read of
      `profile.notifications.v1`; 'on'/'off'; malformed/missing → default true;
      never throws.
- [X] T006 RED→GREEN: `useProfile.ts` hook — states idle/loading/ready/error,
      retry re-runs load; `useProfile.test.ts` beside hook.

## Phase 3: Shared Primitives (US1)

- [X] T007 [P] RED: `client/src/components/Card/Card.test.tsx` — renders
      children within themed surface container.
- [X] T008 [P] GREEN: `Card.tsx` + `Card.styles.ts` (createStyles(theme)
      factory; surface/card/radius tokens only).
- [X] T009 [P] RED: `client/src/components/AppText/AppText.test.tsx` — variant
      prop renders themed text styles.
- [X] T010 [P] GREEN: `AppText.tsx` (typography tokens only).

## Phase 4: User Story 1 — Profile Screen & Navigation

- [X] T011 RED: `ProfileScreen.test.tsx` — given mocked useProfile ready state:
      renders circle initial, username/email/phone/notification rows, edit icon
      with accessible name, Sign Out + Delete AppButtons (no-op onPress),
      zero image-upload/edit-field controls; light+dark palettes both produce
      styles from theme tokens. Confirm fails.
- [X] T012 GREEN: `ProfileScreen.tsx` + `ProfileScreen.styles.ts` composing
      Card/AppText/AppButton/theme tokens; role-specific content via session
      role param.
- [X] T013 Wire loading/error/retry UI for US2 inside ProfileScreen
      (loading indicator in profile area; error message + Retry button).
- [X] T014 Create route `client/app/profile.tsx`: session gate mirroring
      `app/menu.tsx` (redirect unauthenticated → /sign-in; role/param mismatch
      → own menu); renders `<ProfileScreen />`.
- [X] T015 Make `AppHeader` avatar pressable → `router.push('/profile?role=…')`
      with accessible label + testID; update existing AppHeader expectations if
      any assert avatar markup.

## Phase 5: Polish & Verification

- [X] T016 Run full client gates: `npm run test:client`, `npm run typecheck`,
      `npm run lint:client`, `npm run format:check:client`; fix findings.
- [X] T017 Manual verify on running emulator + web: both roles, light/dark,
      missing-data placeholders, offline error+retry, avatar navigation.
- [X] T018 Update checklist files (`ux.md`, `test.md`) marking validated items;
      mark completed tasks `[X]`.

## Dependencies

- T003→T004, T005, T006 (RED before GREEN)
- T007→T008, T009→T010
- Phase 2 + 3 before Phase 4 UI tasks
- T011→T012; T012 before T013/T014; T014/T015 independent of each other
- T016–T018 last

## Parallel Example

```
# After T002:
T003, T005, T007, T009 can all start together (disjoint files)
```
