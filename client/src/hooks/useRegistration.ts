import { useCallback, useRef, useState } from 'react';
import { sendRegistrationLink } from '../services/authService';
import { checkEmailAvailability } from '../services/registrationApi';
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
    setValidationErrorKey(null);
  }, []);

  const submit = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }

    const validation = validateEverestEmail(email, {
      requireLowercaseDomain: true,
    });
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
      const availability = await checkEmailAvailability(
        email.trim().toLowerCase(),
      );
      if (availability.status === 'alreadyRegistered') {
        setValidationErrorKey('errorEmailAlreadyRegistered');
        setSubmitState('idle');
        return;
      }

      const sendResult = await sendRegistrationLink(email.trim());

      if (sendResult.kind === 'sent') {
        rememberPendingRegistrationEmail(email.trim());
        setSubmitState('sent');
        return;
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
