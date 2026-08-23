import { useCallback, useRef, useState } from 'react';
import {
  createAccountAndSendVerification,
  resendVerificationEmail,
} from '../services/authService';
import { requestResendVerification } from '../services/registrationApi';
import type { FlowError, SubmitState, ValidationMessageKey } from '../types';
import { validateEverestEmail } from '../utils/validation';
import { rememberPendingRegistrationEmail } from '../features/auth/services/verifiedEmailSource';

export function useRegistration() {
  const [email, setEmail] = useState('');
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [validationErrorKey, setValidationErrorKey] =
    useState<ValidationMessageKey | null>(null);
  const [flowError, setFlowError] = useState<FlowError | null>(null);
  const inFlightRef = useRef(false);

  const onEmailChange = useCallback((text: string) => {
    setEmail(text);
  }, []);

  const submit = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }

    const validation = validateEverestEmail(email);
    if (!validation.valid) {
      setValidationErrorKey(validation.errorKey ?? null);
      setSubmitState('idle');
      return;
    }

    setValidationErrorKey(null);
    setFlowError(null);
    inFlightRef.current = true;

    try {
      setSubmitState('sending');
      const sendResult = await createAccountAndSendVerification(email.trim());

      if (sendResult.kind === 'sent') {
        rememberPendingRegistrationEmail(email.trim());
        setSubmitState('sent');
        return;
      }

      if (sendResult.kind === 'emailAlreadyInUse') {
        const resend = await requestResendVerification(email.trim());
        if (resend.ok) {
          const resendResult = await resendVerificationEmail(
            email.trim(),
            resend.tempPassword,
          );
          if (resendResult.kind === 'sent') {
            rememberPendingRegistrationEmail(email.trim());
            setSubmitState('sent');
            return;
          }
        }
      }

      setSubmitState('idle');
    } finally {
      inFlightRef.current = false;
    }
  }, [email]);

  return {
    email,
    onEmailChange,
    submitState,
    validationErrorKey,
    flowError,
    submit,
  };
}
