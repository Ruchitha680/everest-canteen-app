import { shouldPollVerification } from './verificationPolling';

describe('shouldPollVerification', () => {
  it('polls on native only while Verify is focused', () => {
    expect(shouldPollVerification(true, true, 'android')).toBe(true);
    expect(shouldPollVerification(true, true, 'ios')).toBe(true);
    expect(shouldPollVerification(true, false, 'android')).toBe(false);
    expect(shouldPollVerification(true, false, 'ios')).toBe(false);
  });

  it('keeps polling on web even when the tab is hidden', () => {
    expect(shouldPollVerification(true, false, 'web')).toBe(true);
  });

  it('never polls before a verification link has been sent', () => {
    expect(shouldPollVerification(false, true, 'android')).toBe(false);
    expect(shouldPollVerification(false, true, 'web')).toBe(false);
  });
});
