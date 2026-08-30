import { act } from 'react';
import renderer from 'react-test-renderer';
import type { ForgotPasswordState } from '../types';
import { useForgotPassword } from './useForgotPassword';

type RequestResetResult =
  { ok: true } | { ok: false; reason: 'noAccount' | 'transient' };

type HookState = ReturnType<typeof useForgotPassword>;

interface HarnessOptions {
  requestReset?: (email: string) => Promise<RequestResetResult>;
}

function createHarness(options: HarnessOptions = {}) {
  let latest!: HookState;
  function Probe() {
    latest = useForgotPassword(
      options.requestReset ? { requestReset: options.requestReset } : {},
    );
    return null;
  }

  const render = async () => {
    await act(async () => {
      renderer.create(<Probe />);
    });
  };

  return {
    render,
    get state(): HookState {
      return latest;
    },
  };
}

async function setEmail(
  harness: ReturnType<typeof createHarness>,
  value: string,
) {
  await act(async () => {
    harness.state.onEmailChange(value);
  });
}

describe('useForgotPassword', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('starts idle with an empty email and no field error', async () => {
    const harness = createHarness();
    await harness.render();

    expect(harness.state.state).toStrictEqual({ kind: 'idle' });
    expect(harness.state.email).toBe('');
    expect(harness.state.fieldErrorKey).toBeUndefined();
  });

  it('keeps typed characters in the email field', async () => {
    const harness = createHarness();
    await harness.render();

    await setEmail(harness, 'a');

    expect(harness.state.email).toBe('a');
  });

  it('flags an empty submit as required without calling the service', async () => {
    const requestReset = jest.fn();
    const harness = createHarness({ requestReset });
    await harness.render();

    await act(async () => {
      await harness.state.submit();
    });

    expect(harness.state.fieldErrorKey).toBe('errorRequired');
    expect(requestReset).not.toHaveBeenCalled();
    expect(harness.state.state).toStrictEqual({ kind: 'idle' });
  });

  it.each([
    ['not-an-email', 'errorInvalidFormat'],
    ['alice@gmail.com', 'errorWrongDomain'],
  ] as const)(
    'rejects "%s" with %s before any request is sent',
    async (email, expectedKey) => {
      const requestReset = jest.fn();
      const harness = createHarness({ requestReset });
      await harness.render();

      await setEmail(harness, email);
      await act(async () => {
        await harness.state.submit();
      });

      expect(harness.state.fieldErrorKey).toBe(expectedKey);
      expect(requestReset).not.toHaveBeenCalled();
    },
  );

  it('moves through sending to sent on success and clears stale errors', async () => {
    let resolveRequest!: (result: RequestResetResult) => void;
    const requestReset = jest.fn(
      () =>
        new Promise<RequestResetResult>((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const harness = createHarness({ requestReset });
    await harness.render();

    // Stale error from an invalid attempt must clear once the input is valid.
    await act(async () => {
      await harness.state.submit();
    });
    expect(harness.state.fieldErrorKey).toBe('errorRequired');

    await setEmail(harness, 'alice@everest.engineering');
    let pending!: Promise<void>;
    await act(async () => {
      pending = harness.state.submit();
    });

    expect(harness.state.fieldErrorKey).toBeUndefined();
    expect(requestReset).toHaveBeenCalledWith('alice@everest.engineering');
    expect(harness.state.state).toStrictEqual({ kind: 'sending' });

    await act(async () => {
      resolveRequest({ ok: true });
      await pending;
    });

    expect(harness.state.state).toStrictEqual({ kind: 'sent' });
  });

  it('ignores submits while a request is already in flight', async () => {
    let resolveRequest!: (result: RequestResetResult) => void;
    const requestReset = jest.fn(
      () =>
        new Promise<RequestResetResult>((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const harness = createHarness({ requestReset });
    await harness.render();

    await setEmail(harness, 'alice@everest.engineering');
    let firstSubmit!: Promise<void>;
    await act(async () => {
      firstSubmit = harness.state.submit();
    });
    await act(async () => {
      await harness.state.submit();
    });

    expect(requestReset).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRequest({ ok: true });
      await firstSubmit;
    });
  });

  it.each([['noAccount'], ['transient']] as const)(
    'surfaces a failed state when the service reports %s',
    async (reason) => {
      const requestReset = jest.fn().mockResolvedValue({ ok: false, reason });
      const harness = createHarness({ requestReset });
      await harness.render();

      await setEmail(harness, 'alice@everest.engineering');
      await act(async () => {
        await harness.state.submit();
      });

      const state: ForgotPasswordState = harness.state.state;
      expect(state).toStrictEqual({ kind: 'failed', reason });
    },
  );

  it('allows retrying after a failure returns to idle on next submit start', async () => {
    const requestReset = jest
      .fn<Promise<RequestResetResult>, []>()
      .mockResolvedValueOnce({ ok: false, reason: 'transient' })
      .mockResolvedValueOnce({ ok: true });
    const harness = createHarness({ requestReset });
    await harness.render();

    await setEmail(harness, 'alice@everest.engineering');
    await act(async () => {
      await harness.state.submit();
    });
    expect(harness.state.state).toStrictEqual({
      kind: 'failed',
      reason: 'transient',
    });

    await act(async () => {
      await harness.state.submit();
    });

    expect(requestReset).toHaveBeenCalledTimes(2);
    expect(harness.state.state).toStrictEqual({ kind: 'sent' });
  });
});

describe('useForgotPassword async-outcome matrix', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it.each([['noAccount'], ['transient']] as const)(
    'accepts a fresh submitting attempt after a %s failure',
    async (reason) => {
      let resolveSecond!: (result: RequestResetResult) => void;
      const requestReset = jest
        .fn()
        .mockResolvedValueOnce({ ok: false, reason })
        .mockImplementationOnce(
          () =>
            new Promise<RequestResetResult>((resolve) => {
              resolveSecond = resolve;
            }),
        );
      const harness = createHarness({ requestReset });
      await harness.render();

      await setEmail(harness, 'alice@everest.engineering');
      await act(async () => {
        await harness.state.submit();
      });
      expect(harness.state.state).toStrictEqual({
        kind: 'failed',
        reason,
      });

      let pending!: Promise<void>;
      await act(async () => {
        pending = harness.state.submit();
      });

      expect(requestReset).toHaveBeenCalledTimes(2);
      expect(harness.state.state).toStrictEqual({ kind: 'sending' });

      await act(async () => {
        resolveSecond({ ok: true });
        await pending;
      });
      expect(harness.state.state).toStrictEqual({ kind: 'sent' });
    },
  );
});
