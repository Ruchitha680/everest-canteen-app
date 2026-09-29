import {
  isNotificationStatusDenied,
  isNotificationStatusGranted,
  isNotificationStatusUndecided,
  resetNotificationPermissionLatch,
  resolveAndroidNotificationRequest,
} from './notificationPreference';

const NOT_DETERMINED = -1;
const DENIED = 0;
const AUTHORIZED = 1;
const PROVISIONAL = 2;
const EPHEMERAL = 3;

describe('android notification status classification', () => {
  it('treats authorized, provisional and ephemeral as granted', () => {
    expect(isNotificationStatusGranted(AUTHORIZED)).toBe(true);
    expect(isNotificationStatusGranted(PROVISIONAL)).toBe(true);
    expect(isNotificationStatusGranted(EPHEMERAL)).toBe(true);
  });

  it('never treats a denial or an undecided state as granted', () => {
    expect(isNotificationStatusGranted(DENIED)).toBe(false);
    expect(isNotificationStatusGranted(NOT_DETERMINED)).toBe(false);
  });

  it('only a denial counts as denied', () => {
    expect(isNotificationStatusDenied(DENIED)).toBe(true);
    expect(isNotificationStatusDenied(NOT_DETERMINED)).toBe(false);
    expect(isNotificationStatusDenied(AUTHORIZED)).toBe(false);
  });

  it('only an undecided state may be prompted for', () => {
    expect(isNotificationStatusUndecided(NOT_DETERMINED)).toBe(true);
    expect(isNotificationStatusUndecided(DENIED)).toBe(false);
    expect(isNotificationStatusUndecided(AUTHORIZED)).toBe(false);
  });
});

describe('resolveAndroidNotificationRequest', () => {
  beforeEach(() => {
    resetNotificationPermissionLatch();
  });

  it('returns granted for an authorized device without prompting', async () => {
    const request = jest.fn();

    await expect(
      resolveAndroidNotificationRequest(
        async () => AUTHORIZED,
        request,
        async () => false,
      ),
    ).resolves.toBe(true);
    expect(request).not.toHaveBeenCalled();
  });

  it('never re-prompts once the device permission is denied', async () => {
    const request = jest.fn();
    const resolveCurrent = jest.fn(async () => false);

    await expect(
      resolveAndroidNotificationRequest(
        async () => DENIED,
        request,
        resolveCurrent,
      ),
    ).resolves.toBe(false);
    await expect(
      resolveAndroidNotificationRequest(
        async () => DENIED,
        request,
        resolveCurrent,
      ),
    ).resolves.toBe(false);
    await expect(
      resolveAndroidNotificationRequest(
        async () => DENIED,
        request,
        resolveCurrent,
      ),
    ).resolves.toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('prompts when the OS has not decided yet', async () => {
    const request = jest.fn(async () => 'granted' as const);
    let status = NOT_DETERMINED;

    await expect(
      resolveAndroidNotificationRequest(
        async () => status,
        request,
        async () => false,
      ),
    ).resolves.toBe(true);
    status = AUTHORIZED;
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('prompts at most once per session even when the OS keeps reporting undecided', async () => {
    const request = jest.fn(async () => 'denied' as const);
    const resolveCurrent = jest.fn(async () => false);

    await expect(
      resolveAndroidNotificationRequest(
        async () => NOT_DETERMINED,
        request,
        resolveCurrent,
      ),
    ).resolves.toBe(false);
    await expect(
      resolveAndroidNotificationRequest(
        async () => NOT_DETERMINED,
        request,
        resolveCurrent,
      ),
    ).resolves.toBe(false);
    await expect(
      resolveAndroidNotificationRequest(
        async () => NOT_DETERMINED,
        request,
        resolveCurrent,
      ),
    ).resolves.toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('reports the live device state when the native lookup throws', async () => {
    const request = jest.fn(async () => 'denied' as const);
    const resolveCurrent = jest.fn(async () => false);

    await expect(
      resolveAndroidNotificationRequest(
        async () => {
          throw new Error('no native module');
        },
        request,
        resolveCurrent,
      ),
    ).resolves.toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
    expect(resolveCurrent).toHaveBeenCalled();
  });

  it('reports the live device state when the prompt is refused', async () => {
    const request = jest.fn(async () => 'never_ask_again' as const);

    await expect(
      resolveAndroidNotificationRequest(
        async () => NOT_DETERMINED,
        request,
        async () => false,
      ),
    ).resolves.toBe(false);
  });

  it('prompts when no native status reader is available', async () => {
    const request = jest.fn(async () => 'granted' as const);

    await expect(
      resolveAndroidNotificationRequest(null, request, async () => false),
    ).resolves.toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
