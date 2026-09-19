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

      // Duplicate guard: an email that already owns a completed account can
      // never start registration. Blocked BEFORE any link is sent or account
      // is provisioned, with a clear inline error and no navigation.
      const availability = await checkEmailAvailability(
        email.trim().toLowerCase(),
      );
      console.log('[reg-debug] A availability', availability);
      if (availability.status === 'alreadyRegistered') {
        setValidationErrorKey('errorEmailAlreadyRegistered');
        setSubmitState('idle');
        return;
      }

      const sendResult = await sendRegistrationLink(email.trim());

      if (sendResult.kind === 'sent') {
        console.log('[reg-debug] A link sent for', email.trim());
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
