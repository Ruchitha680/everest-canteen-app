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

interface LoginForm {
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

    onConflictChange?.(true);

    signIn(email, password)
      .then((result) => {
        if (result.ok) {
          setFieldErrors({});
          roleRef.current = result.role;

          if ('sessionConflict' in result && result.sessionConflict) {
            setConflictInfo(result.conflictInfo);
            onConflictChange?.(true);
            return;
          }

          onConflictChange?.(false);
          onSignIn?.(result.role);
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
        const role = roleRef.current ?? session.role;
        if (role) {
          onSignIn?.(role);
        }
        setPendingNavigate(true);
      }
    } catch {
      // continueHere() reports its own failures through the conflict error,
      // so it never throws; this only guards the surrounding bookkeeping.
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleGoBack(): Promise<void> {
    setIsSubmitting(true);
    try {
      await goBack();
      resetConflict();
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
