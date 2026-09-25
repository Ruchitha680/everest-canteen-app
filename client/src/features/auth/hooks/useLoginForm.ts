import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';

import strings from '../../../constants/strings.json';
import type { Role, ValidationError } from '../types';
import { signIn, signOutLocally, validateEmail } from '../services/authService';
import { useSessionConflict } from './useSessionConflict';
import { useSession } from '../context/SessionContext';

export type FieldName = 'email' | 'password';

type FieldErrors = Partial<Record<FieldName, string>>;

const ERROR_FIELD: Record<
  Exclude<ValidationError, 'accountNotFound'>,
  FieldName
> = {
  emailRequired: 'email',
  emailInvalid: 'email',
  organizationOnly: 'email',
  userDisabled: 'email',
  passwordRequired: 'password',
  invalidCredentials: 'password',
  tooManyRequests: 'password',
  networkError: 'password',
  unexpectedError: 'password',
};

export interface LoginForm {
  email: string;
  password: string;
  fieldErrors: FieldErrors;
  toastMessage: string | null;
  isSubmitting: boolean;
  updateEmail: (text: string) => void;
  updatePassword: (text: string) => void;
  handleSubmit: () => void;
  dismissToast: () => void;
  conflictInfo: ReturnType<typeof useSessionConflict>['conflictInfo'];
  conflictError: ReturnType<typeof useSessionConflict>['error'];
  isInvalidating: boolean;
  handleContinueHere: () => Promise<void>;
  handleGoBack: () => Promise<void>;
}

/**
 * Owns the sign-in form and the session-conflict resolution: field values and
 * per-field errors, the submit lock, the success redirect (deferred until the
 * session reports authenticated) and the "Continue here" takeover.
 */
export function useLoginForm({
  onSignIn,
  onConflictChange,
}: {
  onSignIn?: (role: Role) => void;
  onConflictChange?: (blocked: boolean) => void;
}): LoginForm {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const roleRef = useRef<Role | null>(null);
  const [pendingNavigate, setPendingNavigate] = useState(false);
  const session = useSession();

  const {
    isInvalidating,
    conflictInfo,
    error: conflictError,
    setConflictInfo,
    continueHere,
    goBack,
    reset: resetConflict,
  } = useSessionConflict();

  // After a successful "Continue here" takeover we want to land on the menu.
  // The menu's guard only renders once the session reports authenticated, so we
  // wait for that signal (rather than racing a one-shot navigation with the
  // async role resolution) and navigate when it flips true.
  useEffect(() => {
    if (!pendingNavigate) {
      return;
    }
    if (!session.isAuthenticated) {
      return;
    }
    setPendingNavigate(false);
    const role = roleRef.current ?? session.role;
    if (role) {
      router.replace({ pathname: '/menu', params: { role } });
    }
  }, [pendingNavigate, session.isAuthenticated, session.role]);

  function showToast(message: string): void {
    setToastMessage(message);
  }

  function dismissToast(): void {
    setToastMessage(null);
  }

  function updateEmail(text: string): void {
    setEmail(text);
    dismissToast();
    if (fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: undefined }));
    }
  }

  function updatePassword(text: string): void {
    setPassword(text);
    dismissToast();
    if (fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: undefined }));
    }
  }

  function collectFieldErrors(): FieldErrors {
    const errors: FieldErrors = {};
    const trimmedEmail = email.trim();
    if (trimmedEmail.length === 0) {
      errors.email = strings.auth.errors.emailRequired;
    } else if (!validateEmail(trimmedEmail)) {
      errors.email = strings.auth.errors.emailInvalid;
    }
    if (password.trim().length === 0) {
      errors.password = strings.auth.errors.passwordRequired;
    }
    return errors;
  }

  function handleSubmit(): void {
    if (submittingRef.current) {
      return;
    }
    const localErrors = collectFieldErrors();
    if (Object.keys(localErrors).length > 0) {
      dismissToast();
      setFieldErrors(localErrors);
      return;
    }
    submittingRef.current = true;
    setIsSubmitting(true);

    // Block sign-in.tsx from redirecting to /menu while this sign-in attempt
    // is in flight. The moment Firebase authenticates, its auth-state listener
    // drives SessionContext to resolve the role on its own (isAuthenticated
    // flips true) — BEFORE the server-side conflict check below has returned.
    // Without an early block, sign-in.tsx would redirect and unmount this
    // component before the conflict popup (if any) could render. The block is
    // released per-branch below: kept for a detected conflict, released for a
    // clean sign-in (to allow navigation) or a failed attempt.
    onConflictChange?.(true);

    signIn(email, password)
      .then((result) => {
        if (result.ok) {
          setFieldErrors({});
          roleRef.current = result.role;

          if ('sessionConflict' in result && result.sessionConflict) {
            // Do NOT publish the role into SessionContext yet. Doing so
            // makes isAuthenticated true and sign-in.tsx would redirect to
            // /menu, unmounting this component before the conflict popup can
            // render. The role is stored in the ref and published later when
            // the user resolves the conflict (see handleContinueHere). The
            // redirect block stays armed so the popup shows.
            setConflictInfo(result.conflictInfo);
            onConflictChange?.(true);
            return;
          }

          // No conflict: release the redirect block and publish the role into
          // the session immediately on every successful sign-in. This was
          // historically skipped for persisted sessions so the SessionContext
          // reactor could resolve the role — but that reactor only re-fires
          // when Firebase emits an auth-state change. Right after registering
          // an account the user is already signed in, so no event arrives and
          // isAuthenticated would stay false, leaving the first tap on "Sign
          // In" unable to navigate. Publishing the known role here makes role
          // resolution (and thus navigation) deterministic.
          onConflictChange?.(false);
          onSignIn?.(result.role);
          // Navigate to the menu only once the session reports authenticated
          // (role resolved) so AuthGuard never bounces back to sign-in while
          // the async role fetch is still settling. The pendingNavigate effect
          // below performs the replace, reusing the conflict/takeover pattern.
          setPendingNavigate(true);
          return;
        }
        onConflictChange?.(false);
        if (result.error === 'accountNotFound') {
          showToast(strings.auth.errors.accountNotFound);
          return;
        }
        setFieldErrors({
          [ERROR_FIELD[result.error]]: strings.auth.errors[result.error],
        });
      })
      .catch(() => {
        // Unexpected local failure: surface a message so the member is never
        // silently left on an apparently-inert sign-in screen. Never expose
        // credentials — only the generic error string.
        onConflictChange?.(false);
        setFieldErrors({
          [ERROR_FIELD.unexpectedError]: strings.auth.errors.unexpectedError,
        });
      })
      .finally(() => {
        submittingRef.current = false;
        setIsSubmitting(false);
      });
  }

  async function handleContinueHere(): Promise<void> {
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const result = await continueHere();
      if (result.ok) {
        resetConflict();
        onConflictChange?.(false);
        // Publish the role now that the takeover succeeded. This makes
        // isAuthenticated true so the pendingNavigate effect can navigate
        // to /menu once the session context settles.
        const role = roleRef.current ?? session.role;
        if (role) {
          onSignIn?.(role);
        }
        // The takeover atomically made this device the active session. Landing
        // on the menu is driven by the reactive session state (see the effect
        // above) so it never bounces back to sign-in while the role resolves.
        setPendingNavigate(true);
      }
    } catch {
      // Handled by hook error state
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleGoBack(): Promise<void> {
    setIsSubmitting(true);
    try {
      // Close the conflict prompt and abandon this device's in-flight login
      // attempt: the other (active) device's session is left untouched, but
      // the local Firebase sign-in from the moment the conflict was detected
      // must be revoked so this window cannot keep an authenticated session
      // it chose not to take over. Clearing the session context (rather than
      // letting the revocation look like an expiry) keeps the sign-in screen
      // clean so the member can still go back to their other session.
      await goBack();
      resetConflict();
      // Clear the session (and thus isAuthenticated) BEFORE releasing the
      // redirect block so sign-in.tsx never transiently redirects to /menu;
      // the auth-state reactor may already have resolved the role for this
      // in-flight sign-in attempt.
      session.clearSession();
      await signOutLocally();
      onConflictChange?.(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  return {
    email,
    password,
    fieldErrors,
    toastMessage,
    isSubmitting,
    updateEmail,
    updatePassword,
    handleSubmit,
    dismissToast,
    conflictInfo,
    conflictError,
    isInvalidating,
    handleContinueHere,
    handleGoBack,
  };
}
