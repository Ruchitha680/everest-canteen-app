import { Platform } from 'react-native';

jest.mock('firebase/auth', () => ({
  sendSignInLinkToEmail: jest.fn(),
  signOut: jest.fn(async () => undefined),
}));

jest.mock('./firebase', () => ({
  getFirebaseAuth: jest.fn(() => ({ mockAuthInstance: true })),
}));

import { sendSignInLinkToEmail } from 'firebase/auth';
import { sendRegistrationLink } from './authService';

const mockSendSignInLinkToEmail = jest.mocked(sendSignInLinkToEmail);

describe('sendRegistrationLink', () => {
  // EXPO_PUBLIC_VERIFICATION_CONTINUE_URL is inlined by the Expo babel
  // pipeline, so its override path cannot be exercised at test runtime.
  beforeEach(() => {
    mockSendSignInLinkToEmail.mockReset();
    (Platform as { OS: string }).OS = 'ios';
  });

  it('returns to the active web origin on web', async () => {
    (Platform as { OS: string }).OS = 'web';
    mockSendSignInLinkToEmail.mockResolvedValue(undefined as never);

    await expect(
      sendRegistrationLink('alice@everest.engineering'),
    ).resolves.toStrictEqual({ kind: 'sent' });

    const [, , settings] = mockSendSignInLinkToEmail.mock.calls[0]!;
    expect((settings as { url: string }).url).toBe(
      `${window.location.origin}/complete-profile?src=verify-return&email=alice%40everest.engineering`,
    );
  });

  it('falls back to the custom scheme on Android', async () => {
    (Platform as { OS: string }).OS = 'android';
    mockSendSignInLinkToEmail.mockResolvedValue(undefined as never);

    await expect(
      sendRegistrationLink('alice@everest.engineering'),
    ).resolves.toStrictEqual({ kind: 'sent' });

    const [, , settings] = mockSendSignInLinkToEmail.mock.calls[0]!;
    expect((settings as { url: string }).url).toBe(
      'everestcanteen://complete-profile?src=verify-return&email=alice%40everest.engineering',
    );
  });
});
