import { act } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { EmailVerifiedScreen } from './EmailVerifiedScreen';

const mockNotify = jest.fn();

jest.mock('../../services/emailLinkHandoff', () => ({
  notifyOriginalTab: (oobCode: string) => mockNotify(oobCode),
}));

let mockIsProcessing = false;
let mockError: string | null = null;
let mockVerifiedEmail: string | null = null;

jest.mock('../../hooks/useDeepLinkVerification', () => ({
  useDeepLinkVerification: () => ({
    isProcessing: mockIsProcessing,
    error: mockError,
    verifiedEmail: mockVerifiedEmail,
  }),
}));

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: (path: string) => mockReplace(path) }),
  useLocalSearchParams: () => ({ mode: 'signIn', oobCode: 'oob-1' }),
}));

const registration = strings.auth.registration;
const emailVerified = strings.auth.emailVerified;

beforeEach(() => {
  mockIsProcessing = false;
  mockError = null;
  mockVerifiedEmail = 'alice@everest.engineering';
  mockNotify.mockClear();
  mockReplace.mockClear();
});

async function renderScreen() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={null}>
        <EmailVerifiedScreen />
      </ThemeProvider>,
    );
  });
  return tree.root;
}

function texts(root: ReactTestInstance): string[] {
  return root.findAllByType(Text).map((node) => node.props.children);
}

describe('EmailVerifiedScreen', () => {
  describe('successful verification (TAB 2)', () => {
    it('shows the verified title and return-to-previous-tab message without the registration form', async () => {
      const root = await renderScreen();

      const copy = texts(root);
      expect(copy).toContain(emailVerified.title);
      expect(copy).toContain(emailVerified.returnToPreviousTab);
      expect(copy).not.toContain(registration.title);
      expect(copy).not.toContain(registration.createAccount);
    });

    it('broadcasts the verify-return handoff once on success', async () => {
      await renderScreen();

      expect(mockNotify).toHaveBeenCalledTimes(1);
      expect(mockNotify).toHaveBeenCalledWith('oob-1');
    });

    it('does not complete registration (no completion call and no form controls)', async () => {
      const root = await renderScreen();

      const buttons = root.findAll(
        (node) =>
          node.props.accessibilityRole === 'button' &&
          typeof node.props.onPress === 'function',
      );
      expect(
        buttons.some(
          (b) => b.props.accessibilityLabel === registration.createAccount,
        ),
      ).toBe(false);
    });
  });

  describe('processing state', () => {
    it('shows a progress indicator while verifying', async () => {
      mockIsProcessing = true;
      const root = await renderScreen();

      expect(root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);
      expect(texts(root)).toContain(emailVerified.processing);
    });
  });

  describe('failure state', () => {
    it('shows the error and a back-to-verify action without broadcasting', async () => {
      mockVerifiedEmail = null;
      mockError = 'Invalid verification link';
      const root = await renderScreen();

      expect(texts(root)).toContain('Invalid verification link');
      expect(mockNotify).not.toHaveBeenCalled();

      const backButton = root.findByProps({
        accessibilityRole: 'button',
        accessibilityLabel: emailVerified.backToVerify,
      });
      await act(async () => {
        backButton.props.onPress();
      });
      expect(mockReplace).toHaveBeenCalledWith('/screen/verify');
    });
  });

  describe('success screen (no back-to-verify link)', () => {
    it('shows only the verified message and does not render a back-to-verify link', async () => {
      const root = await renderScreen();

      expect(texts(root)).toContain(emailVerified.title);
      expect(texts(root)).toContain(emailVerified.returnToPreviousTab);
      expect(texts(root)).not.toContain(emailVerified.backToVerify);
      expect(root.findAllByProps({ accessibilityRole: 'link' })).toHaveLength(
        0,
      );
      expect(mockReplace).not.toHaveBeenCalled();
    });
  });
});
