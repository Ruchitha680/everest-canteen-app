export type SubmitState = 'idle' | 'sending' | 'sent' | 'error';

export type ValidationMessageKey =
  | 'errorRequired'
  | 'errorInvalidFormat'
  | 'errorWrongDomain'
  | 'errorEmailAlreadyRegistered';

export type EmailFormatErrorKey = Exclude<
  ValidationMessageKey,
  'errorEmailAlreadyRegistered'
>;

export type FlowError = 'sendFailed';
