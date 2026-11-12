import { act } from 'react';
import { Platform, StyleSheet, Text, TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import { router, useLocalSearchParams } from 'expo-router';
import strings from '../constants/strings.json';
import { useRegistration } from '../hooks/useRegistration';
import { useVerificationDetection } from '../features/auth/hooks/useVerificationDetection';
import {
  peekPendingRegistrationEmail,
  rememberPendingRegistrationEmail,
} from '../features/auth/services/verifiedEmailSource';
import { subscribeToVerifyReturn } from '../features/auth/services/emailLinkHandoff';
import { ThemeProvider } from '../theme/ThemeProvider';
import { getTheme } from '../theme/theme';
import { FORM_MAX_WIDTH } from '../features/auth/utils/layoutConstants';
import { createStyles } from './VerifyForm.styles';
import type { SubmitState } from '../types';
import { VerifyScreen } from './VerifyScreen';

jest.mock('expo-router', () => ({
  router: {
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  useLocalSearchParams: jest.fn(() => ({})),
}));

const mockRouterBack = router.back as jest.Mock;
const mockRouterReplace = router.replace as jest.Mock;
const mockRouterCanGoBack = router.canGoBack as jest.Mock;
const mockUseLocalSearchParams = jest.mocked(useLocalSearchParams);

jest.mock('../hooks/useRegistration', () => ({
  useRegistration: jest.fn(),
}));

const mockUseRegistration = jest.mocked(useRegistration);

jest.mock('../features/auth/hooks/useVerificationDetection', () => ({
  useVerificationDetection: jest.fn(),
}));

const mockUseVerificationDetection = jest.mocked(useVerificationDetection);

jest.mock('../features/auth/services/verifiedEmailSource', () => ({
  rememberPendingRegistrationEmail: jest.fn(),
  peekPendingRegistrationEmail: jest.fn(() => null),
}));

jest.mock('../features/auth/services/emailLinkHandoff', () => ({
  subscribeToVerifyReturn: jest.fn(() => jest.fn()),
}));

const mockToastShow = jest.fn();
const mockToastDismiss = jest.fn();
jest.mock('../features/toast/context/ToastContext', () => ({
  useToast: () => ({
    show: mockToastShow,
    dismiss: mockToastDismiss,
    isActive: () => false,
  }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const mockRememberPendingRegistrationEmail = jest.mocked(
  rememberPendingRegistrationEmail,
);
const mockPeekPendingRegistrationEmail = jest.mocked(
  peekPendingRegistrationEmail,
);
const mockSubscribeToVerifyReturn = jest.mocked(subscribeToVerifyReturn);

function mockRegistration(
  overrides: Partial<ReturnType<typeof useRegistration>> & {
    submitState?: SubmitState;
  },
): void {
  const { submitState = 'idle', ...rest } = overrides;
  mockUseRegistration.mockReturnValue({
    email: 'alice@everest.engineering',
    onEmailChange: jest.fn(),
    submit: jest.fn().mockResolvedValue(undefined),
    validationErrorKey: null,
    flowError: null,
    submitState,
    ...rest,
  });
}

async function renderTree(colorScheme: 'light' | 'dark' = 'light') {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={colorScheme}>
        <VerifyScreen />
      </ThemeProvider>,
    );
  });
  return tree;
}

async function renderScreen(colorScheme: 'light' | 'dark' = 'light') {
  const tree = await renderTree(colorScheme);
  return tree.root;
}

function detectionOptions(): Parameters<typeof useVerificationDetection>[0] {
  const options = mockUseVerificationDetection.mock.calls.at(-1)?.[0];
  if (!options) {
    throw new Error('useVerificationDetection was not called');
  }
  return options;
}

describe('VerifyScreen', () => {
  beforeEach(() => {
    mockUseRegistration.mockReset();
    mockRegistration({});
    mockRouterBack.mockClear();
    mockRouterReplace.mockClear();
    mockRouterCanGoBack.mockReset();
    mockRouterCanGoBack.mockReturnValue(true);
    mockUseLocalSearchParams.mockReturnValue({});
    mockRememberPendingRegistrationEmail.mockReset();
    mockPeekPendingRegistrationEmail.mockReset();
    mockPeekPendingRegistrationEmail.mockReturnValue(null);
    mockSubscribeToVerifyReturn.mockReset();
    mockSubscribeToVerifyReturn.mockReturnValue(jest.fn());
    mockToastShow.mockReset();
    mockToastDismiss.mockReset();
    mockUseVerificationDetection.mockReset();
    mockUseVerificationDetection.mockReturnValue({
      state: 'idle',
      handleLandingParameters: jest.fn(),
      reCheck: jest.fn(),
    });
  });

  it('renders the email input and Send Verification Link button', async () => {
    const root = await renderScreen();

    expect(
      root.findByProps({
        children: strings.auth.verify.emailLabel,
      }),
    ).toBeTruthy();
    expect(root.findByProps({ children: strings.auth.registration.sendLink }));
    expect(
      root.findByProps({ testID: 'register-email-input' }).findByType(TextInput)
        .props.placeholder,
    ).toBe(strings.auth.workEmailPlaceholder);
  });

  it('uses the sign-in page typography for heading, subtext, link, and CTA', async () => {
    mockRegistration({ email: '' });
    const root = await renderScreen();
    const theme = getTheme('light');

    const brand = root.findByProps({ children: strings.auth.appName });
    const brandStyle = StyleSheet.flatten(brand.props.style);
    expect(brandStyle.fontFamily).toBe(theme.typography.family.display);
    expect(brandStyle.fontSize).toBe(theme.typography.size[28]);

    const title = root.findByProps({ children: strings.auth.verify.title });
    const titleStyle = StyleSheet.flatten(title.props.style);
    expect(titleStyle.fontFamily).toBe(theme.typography.family.display);
    expect(titleStyle.fontSize).toBe(theme.typography.size[24]);
    expect(titleStyle.lineHeight).toBe(theme.typography.lineHeight[24]);
    expect(titleStyle.color).toBe(theme.colors.introTitle);

    const subtitle = root.findByProps({
      children: strings.auth.verify.subtitle,
    });
    const subtitleStyle = StyleSheet.flatten(subtitle.props.style);
    expect(subtitleStyle.fontFamily).toBe(theme.typography.family.regular);
    expect(subtitleStyle.fontSize).toBe(14);
    expect(subtitleStyle.lineHeight).toBe(19.6);
    expect(subtitleStyle.color).toBe(theme.colors.textSecondary);

    const backLink = root.findByProps({ testID: 'verify-back-to-login' });
    const backLinkText = backLink.findByProps({
      children: strings.auth.verify.backToLogin,
    });
    const backLinkStyle = StyleSheet.flatten(backLinkText.props.style);
    expect(backLinkStyle.fontFamily).toBe(theme.typography.family.semibold);
    expect(backLinkStyle.fontSize).toBe(theme.typography.size.sm);
    expect(backLinkStyle.color).toBe(theme.colors.heading);

    const cta = root.findByProps({
      children: strings.auth.registration.sendLink,
    });
    const ctaStyle = StyleSheet.flatten(cta.props.style);
    expect(ctaStyle.fontFamily).toBe(theme.typography.family.semibold);
    expect(ctaStyle.fontSize).toBe(theme.typography.size.md);

    const input = root.findByProps({ testID: 'register-email-input' });
    expect(
      StyleSheet.flatten(input.findByType(TextInput).props.style)
        .backgroundColor,
    ).toBe(theme.colors.surface);
    const button = cta.parent!;
    const buttonStyle = StyleSheet.flatten(button.props.style);
    expect(buttonStyle.backgroundColor).toBe(theme.colors.authDisabledButton);
    expect(buttonStyle.borderRadius).toBe(theme.radius.control);
    expect(buttonStyle.minHeight).toBe(
      theme.dimensions.verificationButtonHeight,
    );
    expect(StyleSheet.flatten(cta.props.style).color).toBe(
      theme.colors.authDisabledButtonText,
    );
  });

  it('uses dark text for the disabled send-link action in dark mode', async () => {
    mockRegistration({ email: '' });
    const root = await renderScreen('dark');
    const theme = getTheme('dark');
    const cta = root.findByProps({
      children: strings.auth.registration.sendLink,
    });

    expect(StyleSheet.flatten(cta.props.style).color).toBe(
      theme.colors.authDisabledButtonText,
    );
    expect(theme.colors.authDisabledButtonText).toBe('#25231F');
  });

  it('constrains the form to the same max width as the sign-in page', () => {
    const theme = getTheme('light');

    expect(StyleSheet.flatten(createStyles(theme, true).form).maxWidth).toBe(
      FORM_MAX_WIDTH,
    );
    expect(StyleSheet.flatten(createStyles(theme, false).form).maxWidth).toBe(
      FORM_MAX_WIDTH,
    );
  });

  it('forwards typed emails to the hook and submits on press', async () => {
    const onEmailChange = jest.fn();
    const submit = jest.fn().mockResolvedValue(undefined);
    mockRegistration({ onEmailChange, submit });

    const root = await renderScreen();
    const input = root.findByProps({ testID: 'register-email-input' });

    await act(async () => {
      input.props.onChangeText('bob@everest.engineering');
    });
    expect(onEmailChange).toHaveBeenCalledWith('bob@everest.engineering');

    const button = root.findByProps({ accessibilityRole: 'button' });
    await act(async () => {
      button.props.onPress();
    });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('shows a success toast and disables the button after sending (no resend)', async () => {
    mockRegistration({ submitState: 'sent' });

    const root = await renderScreen();
    const texts = root.findAllByType(Text).map((node) => node.props.children);

    expect(texts).not.toContain(
      'Verification link sent. Please check in the spam to complete your profile.',
    );
    expect(texts).not.toContain(
      "If you haven't got the link, please recheck the email.",
    );

    expect(mockToastShow).toHaveBeenCalledTimes(1);
    expect(mockToastShow).toHaveBeenCalledWith(
      strings.auth.registration.sentLinkToast,
      {
        header: strings.auth.registration.sentLinkHeader,
        type: 'success',
      },
    );

    const buttons = root
      .findAllByProps({ accessibilityRole: 'button' })
      .filter((node) => typeof node.props.onPress === 'function');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.props.disabled).toBe(true);
  });

  it('fires the link-sent toast exactly once on the failure-free idle -> sent transition', async () => {
    const tree = await renderTree();

    expect(mockToastShow).not.toHaveBeenCalled();

    mockRegistration({ submitState: 'sent' });
    await act(async () => {
      tree.update(
        <ThemeProvider colorScheme="light">
          <VerifyScreen />
        </ThemeProvider>,
      );
    });

    expect(mockToastShow).toHaveBeenCalledTimes(1);
    expect(mockToastShow).toHaveBeenCalledWith(
      strings.auth.registration.sentLinkToast,
      {
        header: strings.auth.registration.sentLinkHeader,
        type: 'success',
      },
    );

    await act(async () => {
      tree.update(
        <ThemeProvider colorScheme="light">
          <VerifyScreen />
        </ThemeProvider>,
      );
    });
    expect(mockToastShow).toHaveBeenCalledTimes(1);
  });

  it('never shows a failure banner and keeps the button retryable', async () => {
    mockRegistration({ submitState: 'error', flowError: 'sendFailed' });

    const root = await renderScreen();
    const texts = root.findAllByType(Text).map((node) => node.props.children);

    expect(texts).not.toContain(
      "We couldn't send the verification email. Please try again.",
    );

    const button = root.findByProps({ accessibilityRole: 'button' });
    expect(button.props.disabled).toBe(false);
  });

  it('never shows an already-registered dead end', async () => {
    mockRegistration({ submitState: 'sent', flowError: null });

    const root = await renderScreen();
    const texts = root.findAllByType(Text).map((node) => node.props.children);

    expect(texts).not.toContain(
      'This email is already registered. Try signing in instead.',
    );

    const button = root.findByProps({ accessibilityRole: 'button' });
    expect(button.props.disabled).toBe(true);
  });

  it('surfaces validation messages through the shared input error prop', async () => {
    mockRegistration({ validationErrorKey: 'errorWrongDomain' });

    const root = await renderScreen();

    expect(
      root.findByProps({
        children: strings.auth.errors.organizationOnly,
      }),
    ).toBeTruthy();
  });

  it('asks for a lowercase domain when the domain is capitalised', async () => {
    mockRegistration({ validationErrorKey: 'errorDomainCase' });

    const root = await renderScreen();

    expect(
      root.findByProps({
        children: strings.auth.signUp.errors.emailDomainCase,
      }),
    ).toBeTruthy();
  });

  it('blocks a taken email at the verify screen with an already-registered toast and a sign-in link', async () => {
    mockRegistration({ validationErrorKey: 'errorEmailAlreadyRegistered' });

    const root = await renderScreen();

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).not.toContain(
      strings.auth.registration.emailAlreadyRegistered,
    );

    expect(mockToastShow).toHaveBeenCalledTimes(1);
    expect(mockToastShow).toHaveBeenCalledWith(
      strings.auth.registration.emailAlreadyRegisteredToast,
      {
        header: strings.auth.registration.emailAlreadyRegisteredHeader,
        type: 'error',
      },
    );

    expect(mockRouterReplace).not.toHaveBeenCalled();
    expect(mockRouterBack).not.toHaveBeenCalled();

    const signInLink = root.findByProps({ testID: 'verify-go-signin' });
    await act(async () => {
      signInLink.props.onPress();
    });
    expect(mockRouterReplace).toHaveBeenCalledTimes(1);
    expect(mockRouterReplace).toHaveBeenCalledWith('/sign-in');
  });

  it('returns to the login screen when the back link is pressed', async () => {
    const root = await renderScreen();

    const backLink = root.findByProps({ testID: 'verify-back-to-login' });
    await act(async () => {
      backLink.props.onPress();
    });

    expect(mockRouterBack).toHaveBeenCalledTimes(1);
  });

  it('redirects to sign-in instead of GO_BACK when there is no back stack on web', async () => {
    mockRouterCanGoBack.mockReturnValue(false);
    const root = await renderScreen();

    const backLink = root.findByProps({ testID: 'verify-back-to-login' });
    await act(async () => {
      backLink.props.onPress();
    });

    expect(mockRouterBack).not.toHaveBeenCalled();
    expect(mockRouterReplace).toHaveBeenCalledWith('/sign-in');
  });

  it('passes no pending email and inactive detection while idle', async () => {
    await renderScreen();

    expect(mockRememberPendingRegistrationEmail).not.toHaveBeenCalled();
    const options = detectionOptions();
    expect(options.pendingEmail).toBeNull();
    expect(options.active).toBe(false);
  });

  it('activates detection once sent while the hook layer remembers the email', async () => {
    mockRegistration({ submitState: 'sent' });

    await renderScreen();

    expect(mockRememberPendingRegistrationEmail).not.toHaveBeenCalled();
    const options = detectionOptions();
    expect(options.pendingEmail).toBe('alice@everest.engineering');
    expect(options.active).toBe(true);
  });

  it('forwards landing parameters to the detection hook exactly once', async () => {
    mockUseLocalSearchParams.mockReturnValue({
      mode: 'verifyEmail',
      oobCode: 'oob-9',
    });
    const handleLandingParameters = jest.fn();
    mockUseVerificationDetection.mockReturnValue({
      state: 'idle',
      handleLandingParameters,
      reCheck: jest.fn(),
    });

    await renderScreen();

    expect(handleLandingParameters).toHaveBeenCalledTimes(1);
    expect(handleLandingParameters).toHaveBeenCalledWith({
      mode: 'verifyEmail',
      oobCode: 'oob-9',
    });
  });

  it('navigates to complete profile exactly once when detection verifies', async () => {
    await renderScreen();

    const options = detectionOptions();
    await act(async () => {
      options.onVerified();
    });

    expect(mockRouterReplace).toHaveBeenCalledTimes(1);
    expect(mockRouterReplace).toHaveBeenCalledWith('/(auth)/complete-profile');
  });

  describe('cross-tab auto-detection (SPEC 012)', () => {
    it('subscribes to the verify-return broadcast once the link is sent', async () => {
      mockRegistration({ submitState: 'sent' });

      await renderScreen();

      expect(mockSubscribeToVerifyReturn).toHaveBeenCalledTimes(1);
    });

    it('advances to complete profile when another tab broadcasts a verify-return', async () => {
      mockRegistration({ submitState: 'sent' });
      mockUseVerificationDetection.mockReturnValue({
        state: 'idle',
        handleLandingParameters: jest.fn(),
        reCheck: jest.fn(),
      });

      await renderScreen();

      const handler = mockSubscribeToVerifyReturn.mock.calls.at(-1)?.[0];
      expect(handler).toBeDefined();
      await act(async () => {
        handler!('oob-abc');
      });
      expect(mockRouterReplace).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).toHaveBeenCalledWith(
        '/(auth)/complete-profile',
      );
    });

    it('does not advance on a verify-return broadcast once detection has settled', async () => {
      mockRegistration({ submitState: 'sent' });
      mockUseVerificationDetection.mockReturnValue({
        state: 'alreadyRegistered',
        handleLandingParameters: jest.fn(),
        reCheck: jest.fn(),
      });

      await renderScreen();

      const handler = mockSubscribeToVerifyReturn.mock.calls.at(-1)?.[0];
      await act(async () => {
        handler!('oob-abc');
      });
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });

    it('unsubscribes from the broadcast when the link is no longer sent', async () => {
      const unsubscribe = jest.fn();
      mockSubscribeToVerifyReturn.mockReturnValue(unsubscribe);
      mockRegistration({ submitState: 'sent' });

      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(
          <ThemeProvider colorScheme="light">
            <VerifyScreen />
          </ThemeProvider>,
        );
      });
      expect(subscribeToVerifyReturn).toHaveBeenCalledTimes(1);

      await act(async () => {
        tree.unmount();
      });
      expect(unsubscribe).toHaveBeenCalledTimes(1);
    });

    it('re-checks on tab focus and visibility change while the link is sent (web)', async () => {
      const reCheck = jest.fn();
      mockUseVerificationDetection.mockReturnValue({
        state: 'idle',
        handleLandingParameters: jest.fn(),
        reCheck,
      });
      mockRegistration({ submitState: 'sent' });

      const addFocus = jest.fn();
      const removeFocus = jest.fn();
      const addVisible = jest.fn();
      const removeVisible = jest.fn();
      const replace = jest.replaceProperty(Platform, 'OS', 'web');
      jest
        .spyOn(window, 'addEventListener')
        .mockImplementation(addFocus as never);
      jest
        .spyOn(window, 'removeEventListener')
        .mockImplementation(removeFocus as never);
      jest
        .spyOn(document, 'addEventListener')
        .mockImplementation(addVisible as never);
      jest
        .spyOn(document, 'removeEventListener')
        .mockImplementation(removeVisible as never);

      await renderScreen();

      const focusHandler = addFocus.mock.calls.find(
        ([name]) => name === 'focus',
      )?.[1] as () => void;
      const visibleHandler = addVisible.mock.calls.find(
        ([name]) => name === 'visibilitychange',
      )?.[1] as () => void;

      await act(async () => {
        focusHandler();
      });
      await act(async () => {
        visibleHandler();
      });
      expect(reCheck).toHaveBeenCalledTimes(2);

      replace.restore();
      jest.restoreAllMocks();
    });
  });

  describe('recovery UI', () => {
    const registration = strings.auth.registration;

    function mockDetectionState(
      state:
        | 'idle'
        | 'verified'
        | 'transientError'
        | 'unrecoverable'
        | 'alreadyRegistered',
      overrides: Partial<ReturnType<typeof useVerificationDetection>> = {},
    ): void {
      mockUseVerificationDetection.mockReset();
      mockUseVerificationDetection.mockReturnValue({
        state,
        handleLandingParameters: jest.fn(),
        reCheck: jest.fn(),
        ...overrides,
      });
    }

    it('renders retry guidance with a working recheck affordance on transient errors', async () => {
      const reCheck = jest.fn();
      mockDetectionState('transientError', { reCheck });

      const root = await renderScreen();

      const texts = root.findAllByType(Text).map((node) => node.props.children);
      expect(texts).toContain(registration.verificationCheckFailed);

      const affordance = root.findByProps({ testID: 'verify-recheck' });
      await act(async () => {
        affordance.props.onPress();
      });
      expect(reCheck).toHaveBeenCalledTimes(1);
    });

    it('hides the recheck affordance outside transient errors', async () => {
      for (const state of ['idle', 'verified', 'unrecoverable'] as const) {
        mockDetectionState(state);
        const root = await renderScreen();
        expect(root.findAllByProps({ testID: 'verify-recheck' })).toHaveLength(
          0,
        );
      }
    });

    it('hides the form behind the completing interstitial on a direct sign-in landing', async () => {
      mockUseLocalSearchParams.mockReturnValue({
        mode: 'signIn',
        oobCode: 'sig-code-1',
      });

      const root = await renderScreen();

      expect(root.findByProps({ testID: 'verify-completing' })).toBeTruthy();
      expect(
        root.findAllByProps({ testID: 'register-email-input' }),
      ).toHaveLength(0);
    });

    it('never auto-resolves from a plain visit even with a remembered email', async () => {
      const reCheck = jest.fn();
      mockDetectionState('idle', { reCheck });
      mockPeekPendingRegistrationEmail.mockReturnValue(
        'persisted@everest.engineering',
      );
      mockRegistration({ submitState: 'sent' });

      await renderScreen();

      expect(reCheck).not.toHaveBeenCalled();
    });

    it('auto-resolves exactly once when arriving back with the email marker', async () => {
      mockPeekPendingRegistrationEmail.mockReturnValue(
        'persisted@everest.engineering',
      );
      const reCheck = jest.fn();
      mockDetectionState('idle', { reCheck });
      mockUseLocalSearchParams.mockReturnValue({
        src: 'verify-return',
      });

      await renderScreen();

      expect(reCheck).toHaveBeenCalledTimes(1);
      expect(detectionOptions().pendingEmail).toBe(
        'persisted@everest.engineering',
      );
    });

    it('ignores the email marker without a remembered address', async () => {
      const reCheck = jest.fn();
      mockDetectionState('idle', { reCheck });
      mockUseLocalSearchParams.mockReturnValue({
        src: 'verify-return',
      });

      await renderScreen();

      expect(reCheck).not.toHaveBeenCalled();
    });

    it('hides the form behind a completing interstitial while resolving an email return', async () => {
      mockPeekPendingRegistrationEmail.mockReturnValue(
        'persisted@everest.engineering',
      );
      mockDetectionState('idle');
      mockUseLocalSearchParams.mockReturnValue({
        src: 'verify-return',
      });

      const root = await renderScreen();

      expect(
        root.findAllByProps({ testID: 'register-email-input' }),
      ).toHaveLength(0);
      expect(root.findByProps({ testID: 'verify-completing' })).toBeTruthy();
    });

    it('reveals the form again when the return resolution fails', async () => {
      mockPeekPendingRegistrationEmail.mockReturnValue(
        'persisted@everest.engineering',
      );
      const reCheck = jest.fn();
      mockDetectionState('transientError', { reCheck });
      mockUseLocalSearchParams.mockReturnValue({
        src: 'verify-return',
      });

      const root = await renderScreen();

      expect(root.findByProps({ testID: 'register-email-input' })).toBeTruthy();
      expect(root.findAllByProps({ testID: 'verify-completing' })).toHaveLength(
        0,
      );
    });

    it('shows the unavailable message on unrecoverable outcomes and routes back once', async () => {
      mockDetectionState('unrecoverable');

      const root = await renderScreen();

      const texts = root.findAllByType(Text).map((node) => node.props.children);
      expect(texts).toContain(registration.verifiedEmailUnavailable);

      await act(async () => {
        detectionOptions().onUnrecoverable();
      });
      expect(mockRouterReplace).toHaveBeenCalledWith('/screen/verify');
    });

    it('blocks a duplicate landing with an already-registered toast and no navigation', async () => {
      mockDetectionState('alreadyRegistered');

      const root = await renderScreen();

      const texts = root.findAllByType(Text).map((node) => node.props.children);
      expect(texts).not.toContain(registration.emailAlreadyRegistered);

      expect(mockToastShow).toHaveBeenCalledTimes(1);
      expect(mockToastShow).toHaveBeenCalledWith(
        registration.emailAlreadyRegisteredToast,
        {
          header: registration.emailAlreadyRegisteredHeader,
          type: 'error',
        },
      );

      expect(root.findByProps({ testID: 'register-email-input' })).toBeTruthy();
      expect(mockRouterReplace).not.toHaveBeenCalled();

      const signInLink = root.findByProps({ testID: 'verify-go-signin' });
      await act(async () => {
        signInLink.props.onPress();
      });
      expect(mockRouterReplace).toHaveBeenCalledWith('/sign-in');
    });
  });
});
