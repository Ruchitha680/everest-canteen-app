export type SubmitState = 'idle' | 'sending' | 'sent' | 'error';

export type ValidationMessageKey =
  | 'errorRequired'
  | 'errorInvalidFormat'
  | 'errorWrongDomain'
  | 'errorEmailAlreadyRegistered';

// Format/domain checks can never produce the registration-only duplicate key.
export type EmailFormatErrorKey = Exclude<
  ValidationMessageKey,
  'errorEmailAlreadyRegistered'
>;

export type FlowError = 'sendFailed';
