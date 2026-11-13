import type { VerifiedEmailSource } from '../types';
import {
  clearPendingAuthLink,
  clearVerifiedEmail,
  clearPendingRegistrationEmail,
  consumePendingAuthLink,
  consumePendingRegistrationEmail,
  createSessionVerifiedEmailSource,
  createStaticVerifiedEmailSource,
  hasObservedUnverified,
  markUnverifiedObservation,
  peekPendingAuthLink,
  peekPendingRegistrationEmail,
  rememberPendingAuthLink,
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

describe('pending auth link', () => {
  afterEach(() => {
    clearPendingAuthLink();
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('remembers, peeks, and consumes an auth link exactly once', () => {
    rememberPendingAuthLink('everest://auth#link');

    expect(peekPendingAuthLink()).toBe('everest://auth#link');
    expect(consumePendingAuthLink()).toBe('everest://auth#link');
    expect(peekPendingAuthLink()).toBeNull();
    expect(consumePendingAuthLink()).toBeNull();
  });

  it('clears the pending auth link', () => {
    rememberPendingAuthLink('everest://auth#link');
    clearPendingAuthLink();

    expect(peekPendingAuthLink()).toBeNull();
  });

  it('falls back to storage when the in-memory cache is cold', () => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: jest.fn(() => 'everest://auth#stored'),
      setItem: jest.fn(),
      removeItem: jest.fn(),
    };

    expect(peekPendingAuthLink()).toBe('everest://auth#stored');
  });
});

describe('storage failures (private mode)', () => {
  afterEach(() => {
    clearPendingAuthLink();
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('falls back to memory-safe nulls when localStorage throws', () => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: jest.fn(() => {
        throw new Error('blocked');
      }),
      setItem: jest.fn(() => {
        throw new Error('blocked');
      }),
      removeItem: jest.fn(() => {
        throw new Error('blocked');
      }),
    };

    consumePendingRegistrationEmail();
    clearPendingRegistrationEmail();
    clearVerifiedEmail();

    expect(peekPendingRegistrationEmail()).toBeNull();
    expect(peekPendingAuthLink()).toBeNull();
    expect(consumePendingAuthLink()).toBeNull();
    expect(hasObservedUnverified()).toBe(false);

    rememberPendingRegistrationEmail('alice@everest.engineering');
    expect(peekPendingRegistrationEmail()).toBe('alice@everest.engineering');

    rememberPendingAuthLink('everest://auth#mem');
    expect(peekPendingAuthLink()).toBe('everest://auth#mem');

    markUnverifiedObservation();
    expect(hasObservedUnverified()).toBe(true);
  });
});
