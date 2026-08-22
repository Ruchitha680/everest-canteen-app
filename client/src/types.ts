export type SubmitState = 'idle' | 'sending' | 'sent' | 'error';

export type ValidationMessageKey =
  'errorRequired' | 'errorInvalidFormat' | 'errorWrongDomain';

export type FlowError = 'sendFailed';
