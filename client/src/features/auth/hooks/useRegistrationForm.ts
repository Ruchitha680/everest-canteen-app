import { useCallback, useRef, useState } from 'react';
import strings from '../../../constants/strings.json';
import type { CompleteAccount, ProfileCompletionPayload } from '../types';
import { completeAccount } from '../services/profileCompletion';
import {
  validateConfirmPassword,
  validateFullName,
  validatePassword,
  validatePhoneNumber,
  validateRegistration,
  type RegistrationFieldErrors,
} from '../utils/registrationValidation';

export interface RegistrationFormValues {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  confirmPassword: string;
}

interface UseRegistrationFormOptions {
  verifiedEmail: string | null;
  authenticatedEmail?: string | null;
  complete?: CompleteAccount;
  onComplete?: () => void;
}

function buildSubmissionValues(
  values: Omit<RegistrationFormValues, 'email'>,
  verifiedEmail: string | null,
): RegistrationFormValues {
  return { ...values, email: verifiedEmail ?? '' };
}

export function useRegistrationForm({
  verifiedEmail,
  authenticatedEmail = null,
  complete = completeAccount,
  onComplete,
}: UseRegistrationFormOptions) {
  const [values, setValues] = useState<Omit<RegistrationFormValues, 'email'>>({
    fullName: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<RegistrationFieldErrors>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const setField = useCallback(
    (field: keyof Omit<RegistrationFormValues, 'email'>, value: string) => {
      setValues((previous) => ({ ...previous, [field]: value }));
    },
    [],
  );

  // Removes the error for a single field only, so editing one field can
  // never clear (or show) an error on an unrelated field.
  const clearFieldError = useCallback(
    (field: keyof Omit<RegistrationFormValues, 'email'>) => {
      setErrors((previous) => {
        if (!(field in previous)) {
          return previous;
        }
        const next = { ...previous };
        delete next[field];
        return next;
      });
    },
    [],
  );

  const setFullName = useCallback(
    (fullName: string) => {
      setField('fullName', fullName);
      setErrors((previous) => {
        if (!('fullName' in previous)) {
          return previous;
        }
        const next = { ...previous };
        const fullNameError = validateFullName(fullName);
        if (fullNameError) {
          next.fullName = fullNameError;
        } else {
          delete next.fullName;
        }
        return next;
      });
    },
    [setField],
  );
  const setPhoneNumber = useCallback(
    (phoneNumber: string) => {
      setField('phoneNumber', phoneNumber.replace(/\D+/g, ''));
      clearFieldError('phoneNumber');
    },
    [setField, clearFieldError],
  );
  const setPassword = useCallback(
    (password: string) => {
      setField('password', password);
      clearFieldError('password');
    },
    [setField, clearFieldError],
  );
  const setConfirmPassword = useCallback(
    (confirmPassword: string) => {
      setField('confirmPassword', confirmPassword);
      clearFieldError('confirmPassword');
    },
    [setField, clearFieldError],
  );

  const blurFullName = useCallback(() => {
    if (values.fullName.trim() === '' && !errors.fullName) {
      return;
    }
    const fullNameError = validateFullName(values.fullName);
    setErrors((previous) => {
      const next = { ...previous };
      if (fullNameError) {
        next.fullName = fullNameError;
      } else {
        delete next.fullName;
      }
      return next;
    });
  }, [values.fullName, errors.fullName]);

  const blurPhoneNumber = useCallback(() => {
    if (values.phoneNumber === '' && !errors.phoneNumber) {
      return;
    }
    const phoneError = validatePhoneNumber(values.phoneNumber);
    setErrors((previous) => {
      const next = { ...previous };
      if (phoneError) {
        next.phoneNumber = phoneError;
      } else {
        delete next.phoneNumber;
      }
      return next;
    });
  }, [values.phoneNumber, errors.phoneNumber]);

  const blurPassword = useCallback(() => {
    if (values.password === '' && !errors.password) {
      return;
    }
    const passwordError = validatePassword(values.password);
    setErrors((previous) => {
      const next = { ...previous };
      if (passwordError) {
        next.password = passwordError;
      } else {
        delete next.password;
      }
      return next;
    });
  }, [values.password, errors.password]);

  const blurConfirmPassword = useCallback(() => {
    if (values.confirmPassword === '' && !errors.confirmPassword) {
      return;
    }
    const confirmPasswordError = validateConfirmPassword(
      values.confirmPassword,
      values.password,
    );
    setErrors((previous) => {
      const next = { ...previous };
      if (confirmPasswordError) {
        next.confirmPassword = confirmPasswordError;
      } else {
        delete next.confirmPassword;
      }
      return next;
    });
  }, [values.confirmPassword, values.password, errors.confirmPassword]);

  const submit = useCallback(async () => {
    if (submittingRef.current || !verifiedEmail) {
      return;
    }

    const submissionValues = buildSubmissionValues(values, verifiedEmail);
    const fieldErrors = validateRegistration(
      submissionValues,
      authenticatedEmail,
    );
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }
    setErrors({});

    const payload: ProfileCompletionPayload = {
      fullName: submissionValues.fullName.trim(),
      email: submissionValues.email.trim().toLowerCase(),
      phoneNumber: submissionValues.phoneNumber.trim(),
      password: submissionValues.password,
    };

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      await complete(payload);
      onComplete?.();
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : strings.auth.registration.genericError,
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    authenticatedEmail,
    complete,
    onComplete,
    values.confirmPassword,
    values.fullName,
    values.password,
    values.phoneNumber,
    verifiedEmail,
  ]);

  return {
    values: buildSubmissionValues(values, verifiedEmail),
    setFullName,
    blurFullName,
    setPhoneNumber,
    blurPhoneNumber,
    blurPassword,
    blurConfirmPassword,
    setPassword,
    setConfirmPassword,
    isSubmitting,
    errors,
    errorMessage,
    submit,
  };
}
