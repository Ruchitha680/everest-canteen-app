import { useCallback, useRef, useState } from 'react';
import { validateChefOrEverestEmail } from '../../../utils/validation';
import type { EmailFormatErrorKey } from '../../../types';
import type { ForgotPasswordState } from '../types';
import {
  requestPasswordReset,
  type RequestResetResult,
} from '../services/passwordResetService';

interface UseForgotPasswordOptions {
  requestReset?: (email: string) => Promise<RequestResetResult>;
}

export function useForgotPassword(options: UseForgotPasswordOptions = {}): {
  email: string;
  onEmailChange: (text: string) => void;
  fieldErrorKey?: EmailFormatErrorKey;
  state: ForgotPasswordState;
  submit: () => Promise<void>;
} {
  const requestReset =
    options.requestReset ?? ((email: string) => requestPasswordReset(email));

  const [email, setEmail] = useState('');
  const [state, setState] = useState<ForgotPasswordState>({ kind: 'idle' });
  const [fieldErrorKey, setFieldErrorKey] = useState<
    EmailFormatErrorKey | undefined
  >(undefined);
  const submittingRef = useRef(false);

  const onEmailChange = useCallback((text: string) => {
    setEmail(text);
  }, []);

  const submit = useCallback(async () => {
    if (submittingRef.current) {
      return;
    }

    const validation = validateChefOrEverestEmail(email);
    if (!validation.valid) {
      setFieldErrorKey(validation.errorKey);
      setState({ kind: 'idle' });
      return;
    }

    setFieldErrorKey(undefined);
    setState({ kind: 'sending' });
    submittingRef.current = true;

    try {
      const result = await requestReset(email.trim());
      if (result.ok) {
        setState({ kind: 'sent' });
      } else {
        setState({ kind: 'failed', reason: result.reason });
      }
    } catch {
      setState({ kind: 'failed', reason: 'transient' });
    } finally {
      submittingRef.current = false;
    }
  }, [email, requestReset]);

  return {
    email,
    onEmailChange,
    fieldErrorKey,
    state,
    submit,
  };
}
