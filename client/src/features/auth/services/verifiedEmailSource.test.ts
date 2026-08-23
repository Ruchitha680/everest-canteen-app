import type { VerifiedEmailSource } from '../types';
import {
  clearVerifiedEmail,
  clearPendingRegistrationEmail,
  consumePendingRegistrationEmail,
  createSessionVerifiedEmailSource,
  createStaticVerifiedEmailSource,
  hasObservedUnverified,
  markUnverifiedObservation,
  rememberPendingRegistrationEmail,
  sessionVerifiedEmailSource,
  setVerifiedEmail,
  staticVerifiedEmailSource,
} from './verifiedEmailSource';

describe('staticVerifiedEmailSource', () => {
  it('satisfies the VerifiedEmailSource contract', () => {
    expect(typeof staticVerifiedEmailSource.getVerifiedEmail).toBe('function');
  });

  it('resolves a verified email without any user action', async () => {
    const source: VerifiedEmailSource = staticVerifiedEmailSource;

    const email = await source.getVerifiedEmail();

    expect(typeof email).toBe('string');
    expect(email!.length).toBeGreaterThan(0);
  });

  it('allows injecting a specific email for future verification flows', async () => {
    const source = createStaticVerifiedEmailSource('aayush@example.com');

    await expect(source.getVerifiedEmail()).resolves.toBe('aayush@example.com');
  });
});

describe('sessionVerifiedEmailSource', () => {
  afterEach(() => {
    clearVerifiedEmail();
  });

  it('resolves null before any handoff is stored', async () => {
    await expect(
      sessionVerifiedEmailSource.getVerifiedEmail(),
    ).resolves.toBeNull();
  });

  it('returns the stored handoff until it is cleared', async () => {
    setVerifiedEmail('  session.user@everest.engineering  ');

    await expect(sessionVerifiedEmailSource.getVerifiedEmail()).resolves.toBe(
      'session.user@everest.engineering',
    );

    clearVerifiedEmail();

    await expect(
      sessionVerifiedEmailSource.getVerifiedEmail(),
    ).resolves.toBeNull();
  });

  it('exposes an independently constructible session source', async () => {
    setVerifiedEmail('another@everest.engineering');

    await expect(
      createSessionVerifiedEmailSource().getVerifiedEmail(),
    ).resolves.toBe('another@everest.engineering');
  });
});

describe('pendingRegistrationEmail memory', () => {
  afterEach(() => {
    consumePendingRegistrationEmail();
  });

  it('remembers the typed email once and is consumed exactly once', () => {
    rememberPendingRegistrationEmail('  alice@everest.engineering ');

    expect(consumePendingRegistrationEmail()).toBe('alice@everest.engineering');
    expect(consumePendingRegistrationEmail()).toBeNull();
  });

  it('starts empty', () => {
    expect(consumePendingRegistrationEmail()).toBeNull();
  });
});

describe('unverified observation marker', () => {
  afterEach(() => {
    clearPendingRegistrationEmail();
    clearVerifiedEmail();
  });

  it('starts unobserved', () => {
    expect(hasObservedUnverified()).toBe(false);
  });

  it('records an observation until the pending registration is cleared', () => {
    rememberPendingRegistrationEmail('bob@everest.engineering');
    markUnverifiedObservation();
    expect(hasObservedUnverified()).toBe(true);

    clearPendingRegistrationEmail();
    expect(hasObservedUnverified()).toBe(false);
  });
});
