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

  it('uses the verified Hosting App Link on Android', async () => {
    (Platform as { OS: string }).OS = 'android';
    mockSendSignInLinkToEmail.mockResolvedValue(undefined as never);

    await expect(
      sendRegistrationLink('alice@everest.engineering'),
    ).resolves.toStrictEqual({ kind: 'sent' });

    const [, , settings] = mockSendSignInLinkToEmail.mock.calls[0]!;
    expect((settings as { url: string }).url).toBe(
      'https://everest-canteen-71e5a.web.app/auth-action-redirect?src=verify-return&email=alice%40everest.engineering',
    );
  });

  it('keeps the custom scheme for other native platforms', async () => {
    (Platform as { OS: string }).OS = 'ios';
    mockSendSignInLinkToEmail.mockResolvedValue(undefined as never);

    await sendRegistrationLink('alice@everest.engineering');

    const [, , settings] = mockSendSignInLinkToEmail.mock.calls[0]!;
    expect((settings as { url: string }).url).toBe(
      'everestcanteen://complete-profile?src=verify-return&email=alice%40everest.engineering',
    );
  });
});
