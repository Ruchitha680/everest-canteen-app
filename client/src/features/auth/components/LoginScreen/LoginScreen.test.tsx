import { act } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import renderer from 'react-test-renderer';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import strings from '../../../../constants/strings.json';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { radius } from '../../../../theme/radius';
import { signIn } from '../../services/authService';
import type { Role, SessionConflictInfo, SignInResult } from '../../types';
import { LoginScreen } from './LoginScreen';
import { FORM_MAX_WIDTH } from '../../utils/layoutConstants';
import {
  DEFAULT_TOAST_DURATION_MS,
  TOAST_EXIT_DURATION_MS,
} from '../../../toast/constants';

jest.mock('expo-router', () => ({
  router: {
    replace: jest.fn(),
    push: jest.fn(),
  },
}));

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('../../services/authService', () => ({
  SIGN_IN_LATENCY_MS: 500,
  signIn: jest.fn(),
  signOutLocally: (...args: unknown[]) => mockSignOutLocally(...args),
  validateEmail: (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()),
}));

jest.mock('../../services/sessionService', () => ({
  checkSession: jest.fn(),
  invalidateSession: jest.fn(),
}));

jest.mock('../../hooks/useSessionConflict', () => ({
  useSessionConflict: () => ({
    isInvalidating: mockConflict.isInvalidating,
    conflictInfo: mockConflict.conflictInfo,
    error: mockConflict.error,
    setConflictInfo: mockConflict.setConflictInfo,
    continueHere: mockConflict.continueHere,
    goBack: mockConflict.goBack,
    reset: mockConflict.reset,
  }),
}));

jest.mock('../../context/SessionContext', () => ({
  useSession: () => mockSession,
}));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 1280, height: 800 })),
}));

const mockReplace = router.replace as jest.Mock;
const mockPush = router.push as jest.Mock;
const mockSignIn = signIn as jest.Mock;
const mockSignOutLocally = jest.fn();
const mockDimensions = useWindowDimensions as jest.Mock;

const mockConflict = {
  isInvalidating: false,
  conflictInfo: null as import('../../types').SessionConflictInfo | null,
  error: null as string | null,
  setConflictInfo: jest.fn(),
  continueHere: jest.fn().mockResolvedValue({ ok: true }),
  goBack: jest.fn().mockResolvedValue(undefined),
  reset: jest.fn(),
};

const mockSession = {
  clearSession: jest.fn(),
  isAuthenticated: false,
  role: null as import('../../types').Role | null,
};

const theme = getTheme('light');

async function renderLoginScreen(
  colorScheme: 'light' | 'dark' = 'light',
  props: { sessionExpired?: boolean } = {},
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider colorScheme={colorScheme}>
          <LoginScreen sessionExpired={props.sessionExpired} />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

function textInputs(root: renderer.ReactTestInstance) {
  return root.findAllByType(TextInput);
}

function headerView(tree: renderer.ReactTestRenderer) {
  return tree.root
    .findAllByType(View)
    .find(
      (view) =>
        StyleSheet.flatten(view.props.style).backgroundColor === '#ECA508',
    )!;
}

async function submitWith(root: renderer.ReactTestInstance, email: string) {
  const [emailInput, passwordInput] = textInputs(root);
  await act(async () => {
    emailInput!.props.onChangeText(email);
    passwordInput!.props.onChangeText('whatever-non-empty');
  });
  const submit = root.findByProps({ testID: 'login-submit' });
  await act(async () => {
    submit.props.onPress();
  });
}

beforeEach(() => {
  mockConflict.isInvalidating = false;
  mockConflict.conflictInfo = null;
  mockConflict.error = null;
  mockConflict.continueHere.mockReset();
  mockConflict.continueHere.mockResolvedValue({ ok: true });
  mockSession.isAuthenticated = false;
  mockSession.role = null;
});

describe('LoginScreen', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSignIn.mockReset();
  });

  it('renders the charcoal wordmark on the brand header', async () => {
    const tree = await renderLoginScreen();

    const appName = tree.root.findByProps({ children: strings.auth.appName });
    const style = StyleSheet.flatten(appName.props.style);

    expect(style.color).toBe(theme.colors.onPrimary);
    expect(style.fontFamily).toBe(theme.typography.family.display);
    expect(style.fontSize).toBe(theme.typography.size[28]);
  }, 15000);

  it('renders the brand logo badge like the verify screen header', async () => {
    const tree = await renderLoginScreen();

    const image = tree.root.findByType(Image);
    const header = headerView(tree);
    const headerStyle = StyleSheet.flatten(header.props.style);
    expect(headerStyle.backgroundColor).toBe('#ECA508');
    expect(headerStyle.paddingTop).toBe(strings.styles.authHeader.paddingTop);
    expect(headerStyle.paddingBottom).toBe(
      strings.styles.authHeader.paddingBottom,
    );

    const imageStyle = StyleSheet.flatten(image.props.style);
    expect(imageStyle.width).toBe(strings.styles.authHeader.iconWidth);
    expect(imageStyle.height).toBe(strings.styles.authHeader.iconHeight);
    expect(StyleSheet.flatten(image.parent!.props.style).width).toBe(
      strings.styles.authHeader.badgeSize,
    );
    expect(StyleSheet.flatten(image.parent!.props.style).height).toBe(
      strings.styles.authHeader.badgeSize,
    );
    expect(StyleSheet.flatten(image.parent!.props.style).borderRadius).toBe(
      strings.styles.authHeader.badgeRadius,
    );
  });

  it('renders the centralized welcome copy', async () => {
    const tree = await renderLoginScreen();

    const texts = tree.root.findAllByType(Text);
    const renderedTexts = texts.map((node) => node.props.children);

    expect(renderedTexts).toContain(strings.auth.welcomeTitle);
    expect(renderedTexts).toContain(strings.auth.welcomeSubtitle);
  });

  it('renders an email field tuned for email keyboards', async () => {
    const tree = await renderLoginScreen();
    const inputs = textInputs(tree.root);

    expect(inputs.length).toBe(2);
    expect(inputs[0]!.props.testID).toBe('login-email-input');
    expect(inputs[0]!.props.keyboardType).toBe('email-address');
    expect(inputs[0]!.props.placeholder).toBe(
      strings.auth.workEmailPlaceholder,
    );
  });

  it('renders a masked password field and the sign-in action', async () => {
    const tree = await renderLoginScreen();
    const inputs = textInputs(tree.root);

    expect(inputs[1]!.props.secureTextEntry).toBe(true);
    expect(inputs[1]!.props.testID).toBe('login-password-input');
    expect(inputs[1]!.props.placeholder).toBe(strings.auth.passwordPlaceholder);
    expect(
      tree.root.findByProps({ children: strings.auth.signIn }),
    ).toBeDefined();
  });

  it('styles the submit button with brand tokens', async () => {
    const tree = await renderLoginScreen();

    const submit = tree.root.findByProps({ testID: 'login-submit' });
    const style = StyleSheet.flatten(
      typeof submit.props.style === 'function'
        ? submit.props.style({ pressed: false })
        : submit.props.style,
    );

    expect(style.backgroundColor).toBe(theme.colors.black);
    expect(style.borderRadius).toBe(radius.formControl);
    expect(style.minHeight).toBe(
      Math.round(theme.dimensions.authButtonHeight * 0.8),
    );

    const emailInput = tree.root.findByProps({ testID: 'login-email-input' });
    expect(
      StyleSheet.flatten(emailInput.findByType(TextInput).props.style).height,
    ).toBe(Math.round(theme.dimensions.authInputHeight * 0.8));

    const label = tree.root.findByProps({ children: strings.auth.signIn });
    expect(StyleSheet.flatten(label.props.style).fontSize).toBe(
      theme.typography.size.md,
    );
  });

  it('keeps auth controls full-size on phone widths', async () => {
    mockDimensions.mockReturnValue({ width: 480, height: 844 });
    const tree = await renderLoginScreen();
    const submit = tree.root.findByProps({ testID: 'login-submit' });
    const buttonStyle = StyleSheet.flatten(
      typeof submit.props.style === 'function'
        ? submit.props.style({ pressed: false })
        : submit.props.style,
    );
    const emailInput = tree.root.findByProps({ testID: 'login-email-input' });

    expect(buttonStyle.minHeight).toBe(theme.dimensions.authButtonHeight);
    expect(
      StyleSheet.flatten(emailInput.findByType(TextInput).props.style).height,
    ).toBe(theme.dimensions.authInputHeight);
  });

  it('waits for the session to be authenticated before navigating to the menu', async () => {
    mockSignIn.mockResolvedValue({
      ok: true,
      role: 'user',
      sessionPersisted: true,
    });
    mockSession.isAuthenticated = false;
    mockSession.role = null;
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 0, bottom: 0, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 0, height: 0 },
          }}
        >
          <ThemeProvider colorScheme="light">
            <LoginScreen />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });

    await submitWith(tree.root, 'chaitanya@everest.engineering');

    expect(mockSignIn).toHaveBeenCalledWith(
      'chaitanya@everest.engineering',
      'whatever-non-empty',
    );
    await act(async () => {
      tree.update(
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 0, bottom: 0, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 0, height: 0 },
          }}
        >
          <ThemeProvider colorScheme="light">
            <LoginScreen />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });
    expect(mockReplace).not.toHaveBeenCalled();

    mockSession.isAuthenticated = true;
    mockSession.role = 'user';
    await act(async () => {
      tree.update(
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 0, bottom: 0, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 0, height: 0 },
          }}
        >
          <ThemeProvider colorScheme="light">
            <LoginScreen />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role: 'user' },
    });
  });

  it('navigates to the menu with the chef role once the session authenticates', async () => {
    mockSignIn.mockResolvedValue({
      ok: true,
      role: 'chef',
      sessionPersisted: true,
    });
    mockSession.isAuthenticated = true;
    mockSession.role = 'chef';
    const tree = await renderLoginScreen();

    await submitWith(tree.root, 'chef@gmail.com');

    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role: 'chef' },
    });
  });
});

describe('LoginScreen session-conflict continue-here', () => {
  const conflictInfo: SessionConflictInfo = {
    sessionId: 'other-session',
    createdAt: '2026-08-29T00:00:00.000Z',
    lastActiveAt: '2026-08-29T00:00:00.000Z',
  };
  const role: Role = 'user';

  beforeEach(() => {
    mockReplace.mockClear();
    mockSignOutLocally.mockClear();
    mockSession.clearSession.mockClear();
    mockConflict.goBack.mockReset();
    mockConflict.goBack.mockResolvedValue(undefined);
  });

  function element() {
    return (
      <ThemeProvider colorScheme="light">
        <LoginScreen />
      </ThemeProvider>
    );
  }

  it('navigates to the menu when the session role is already resolved', async () => {
    mockConflict.conflictInfo = conflictInfo;
    mockSession.isAuthenticated = true;
    mockSession.role = role;

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(element());
    });

    const continueBtn = tree.root.findByProps({
      testID: 'session-conflict-continue',
    });
    await act(async () => {
      continueBtn.props.onPress();
    });

    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role },
    });
  });

  it('waits for the session role before navigating after Continue here', async () => {
    mockConflict.conflictInfo = conflictInfo;
    mockSession.isAuthenticated = false;
    mockSession.role = null;

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(element());
    });

    const continueBtn = tree.root.findByProps({
      testID: 'session-conflict-continue',
    });
    await act(async () => {
      continueBtn.props.onPress();
    });
    await act(async () => {
      tree.update(element());
    });
    expect(mockReplace).not.toHaveBeenCalled();

    mockSession.isAuthenticated = true;
    mockSession.role = role;
    await act(async () => {
      tree.update(element());
    });
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role },
    });
  });

  it('abandons the local login and clears the session when Go back is pressed', async () => {
    mockConflict.conflictInfo = conflictInfo;
    mockSession.isAuthenticated = true;
    mockSession.role = role;

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(element());
    });

    const goBackBtn = tree.root.findByProps({
      testID: 'session-conflict-go-back',
    });
    await act(async () => {
      goBackBtn.props.onPress();
    });

    expect(mockConflict.goBack).toHaveBeenCalled();
    expect(mockSession.clearSession).toHaveBeenCalled();
    expect(mockSignOutLocally).toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('navigates the chef to the menu when Continue here takes over the session', async () => {
    mockConflict.conflictInfo = conflictInfo;
    mockSession.isAuthenticated = true;
    mockSession.role = 'chef';

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(element());
    });

    const continueBtn = tree.root.findByProps({
      testID: 'session-conflict-continue',
    });
    await act(async () => {
      continueBtn.props.onPress();
    });

    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role: 'chef' },
    });
  });

  it('keeps the chef signed out on this device when Go back is pressed', async () => {
    mockConflict.conflictInfo = conflictInfo;
    mockSession.isAuthenticated = true;
    mockSession.role = 'chef';

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(element());
    });

    const goBackBtn = tree.root.findByProps({
      testID: 'session-conflict-go-back',
    });
    await act(async () => {
      goBackBtn.props.onPress();
    });

    expect(mockConflict.goBack).toHaveBeenCalled();
    expect(mockSession.clearSession).toHaveBeenCalled();
    expect(mockSignOutLocally).toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('LoginScreen validation UX', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSignIn.mockReset();
  });

  it.each([
    ['', '', 'emailRequired'],
    ['', 'secret-123', 'emailRequired'],
    ['chaitanya@', 'secret-123', 'emailInvalid'],
    ['ramesh@gmail.com', '', 'passwordRequired'],
    ['ramesh@gmail.com', 'wrong-pass', 'invalidCredentials'],
    ['someone@gmail.com', 'secret-123', 'organizationOnly'],
    ['chaitanya@everest.engineering', 'secret-123', 'tooManyRequests'],
    ['chaitanya@everest.engineering', 'secret-123', 'userDisabled'],
    ['chaitanya@everest.engineering', 'secret-123', 'unexpectedError'],
  ] as const)(
    'blocks submission for email=%j password=%j and shows the exact message',
    async (email, password, errorKey) => {
      const message =
        strings.auth.errors[errorKey as keyof typeof strings.auth.errors];
      mockSignIn.mockResolvedValue({ ok: false, error: errorKey });
      const tree = await renderLoginScreen();

      const [emailInput, passwordInput] = textInputs(tree.root);
      await act(async () => {
        emailInput!.props.onChangeText(email);
        passwordInput!.props.onChangeText(password);
      });
      const submit = tree.root.findByProps({ testID: 'login-submit' });
      await act(async () => {
        submit.props.onPress();
      });

      const fieldTexts = (label: string) =>
        tree.root
          .findByProps({ children: label })
          .parent!.findAllByType(Text)
          .map((node) => node.props.children);
      const emailTexts = fieldTexts(strings.auth.workEmailLabel);
      const passwordTexts = fieldTexts(strings.auth.passwordLabel);

      const passwordFieldError = [
        'invalidCredentials',
        'passwordRequired',
        'tooManyRequests',
        'unexpectedError',
      ].includes(errorKey);

      if (passwordFieldError) {
        expect(passwordTexts).toContain(message);
        expect(emailTexts).not.toContain(message);
      } else {
        expect(emailTexts).toContain(message);
        expect(passwordTexts).not.toContain(message);
      }
      expect(mockReplace).not.toHaveBeenCalled();
    },
  );

  it('shows both required messages when email and password are empty', async () => {
    mockSignIn.mockClear();
    const tree = await renderLoginScreen();
    const submit = tree.root.findByProps({ testID: 'login-submit' });

    await act(async () => {
      submit.props.onPress();
    });

    const fieldTexts = (label: string) =>
      tree.root
        .findByProps({ children: label })
        .parent!.findAllByType(Text)
        .map((node) => node.props.children);
    expect(fieldTexts(strings.auth.workEmailLabel)).toContain(
      strings.auth.errors.emailRequired,
    );
    expect(fieldTexts(strings.auth.passwordLabel)).toContain(
      strings.auth.errors.passwordRequired,
    );
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('shows the format error together with the password error for a malformed empty-password attempt', async () => {
    mockSignIn.mockClear();
    const tree = await renderLoginScreen();
    const [emailInput] = textInputs(tree.root);
    const submit = tree.root.findByProps({ testID: 'login-submit' });

    await act(async () => {
      emailInput!.props.onChangeText('abc@');
    });
    await act(async () => {
      submit.props.onPress();
    });

    const rendered = tree.root
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(rendered).toContain(strings.auth.errors.emailInvalid);
    expect(rendered).toContain(strings.auth.errors.passwordRequired);
  });

  it('clears a field error as soon as the user types in that field again', async () => {
    mockSignIn.mockResolvedValue({ ok: false, error: 'passwordRequired' });
    const tree = await renderLoginScreen();
    const [emailInput, passwordInput] = textInputs(tree.root);
    const submit = tree.root.findByProps({ testID: 'login-submit' });

    await act(async () => {
      emailInput!.props.onChangeText('chaitanya@everest.engineering');
      passwordInput!.props.onChangeText('');
      submit.props.onPress();
    });
    expect(
      tree.root.findByProps({
        children: strings.auth.errors.passwordRequired,
      }),
    ).toBeDefined();

    await act(async () => {
      passwordInput!.props.onChangeText('n');
    });

    expect(
      tree.root.findAllByProps({
        children: strings.auth.errors.passwordRequired,
      }),
    ).toHaveLength(0);
  });

  it('keeps errors on the other field while typing clears only the edited one', async () => {
    mockSignIn.mockResolvedValue({
      ok: false,
      error: 'organizationOnly',
    });
    const tree = await renderLoginScreen();
    const [emailInput, passwordInput] = textInputs(tree.root);
    const submit = tree.root.findByProps({ testID: 'login-submit' });

    await act(async () => {
      emailInput!.props.onChangeText('someone@gmail.com');
      passwordInput!.props.onChangeText('secret-123');
    });
    await act(async () => {
      submit.props.onPress();
    });
    expect(
      tree.root.findByProps({
        children: strings.auth.errors.organizationOnly,
      }),
    ).toBeDefined();

    await act(async () => {
      passwordInput!.props.onChangeText('secret-1234');
    });
    expect(
      tree.root.findByProps({
        children: strings.auth.errors.organizationOnly,
      }),
    ).toBeDefined();
  });

  it('lets a corrected resubmission navigate to the menu', async () => {
    mockSignIn
      .mockResolvedValueOnce({ ok: false, error: 'invalidCredentials' })
      .mockResolvedValueOnce({
        ok: true,
        role: 'user',
        sessionPersisted: true,
      });
    const tree = await renderLoginScreen();
    const [emailInput, passwordInput] = textInputs(tree.root);
    const submit = tree.root.findByProps({ testID: 'login-submit' });

    await act(async () => {
      emailInput!.props.onChangeText('ramesh@gmail.com');
      passwordInput!.props.onChangeText('wrong-pass');
    });
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockReplace).not.toHaveBeenCalled();
    expect(
      tree.root.findByProps({
        children: strings.auth.errors.invalidCredentials,
      }),
    ).toBeDefined();

    await act(async () => {
      emailInput!.props.onChangeText('chaitanya@everest.engineering');
      passwordInput!.props.onChangeText('secret-123');
      submit.props.onPress();
    });

    mockSession.isAuthenticated = true;
    mockSession.role = 'user';
    await act(async () => {
      tree.update(
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 0, bottom: 0, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 0, height: 0 },
          }}
        >
          <ThemeProvider colorScheme={'light'}>
            <LoginScreen />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role: 'user' },
    });
    const rendered = tree.root
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(rendered).not.toContain(strings.auth.errors.invalidCredentials);
  });
});

describe('LoginScreen account-not-found toast', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockReplace.mockClear();
    mockSignIn.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  async function submitUnknownEmail() {
    mockSignIn.mockResolvedValue({ ok: false, error: 'accountNotFound' });
    const tree = await renderLoginScreen();
    const [emailInput, passwordInput] = textInputs(tree.root);
    await act(async () => {
      emailInput!.props.onChangeText('nobody123@everest.engineering');
      passwordInput!.props.onChangeText('whatever-non-empty');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'login-submit' }).props.onPress();
    });
    return tree;
  }

  it('shows the message as a toast below the register row instead of a field error', async () => {
    const tree = await submitUnknownEmail();
    const message = strings.auth.errors.accountNotFound;

    const toast = tree.root.findByProps({ testID: 'login-toast' });
    expect(toast.findByProps({ accessibilityRole: 'alert' })).toBeTruthy();

    const toastTexts = toast
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(toastTexts).toContain(message);

    const renderedTexts = tree.root
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(renderedTexts.indexOf(strings.auth.registerAction)).toBeLessThan(
      renderedTexts.indexOf(message),
    );

    const emailFieldTexts = tree.root
      .findByProps({ children: strings.auth.workEmailLabel })
      .parent!.findAllByType(Text)
      .map((node) => node.props.children);
    expect(emailFieldTexts).not.toContain(message);

    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('hides the toast automatically after ~3 seconds', async () => {
    const tree = await submitUnknownEmail();

    await act(async () => {
      jest.advanceTimersByTime(DEFAULT_TOAST_DURATION_MS - 1);
    });
    expect(tree.root.findByProps({ testID: 'login-toast' })).toBeDefined();

    await act(async () => {
      jest.advanceTimersByTime(1 + TOAST_EXIT_DURATION_MS + 1);
    });
    expect(tree.root.findAllByProps({ testID: 'login-toast' })).toHaveLength(0);
  });

  it('dismisses the toast as soon as the user types again', async () => {
    const tree = await submitUnknownEmail();
    expect(tree.root.findByProps({ testID: 'login-toast' })).toBeDefined();

    const [emailInput] = textInputs(tree.root);
    await act(async () => {
      emailInput!.props.onChangeText('n');
    });

    expect(tree.root.findAllByProps({ testID: 'login-toast' })).toHaveLength(0);
  });
});

describe('LoginScreen submission trust', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSignIn.mockReset();
  });

  async function fillValidInputs(root: renderer.ReactTestInstance) {
    const [emailInput, passwordInput] = textInputs(root);
    await act(async () => {
      emailInput!.props.onChangeText('chaitanya@everest.engineering');
      passwordInput!.props.onChangeText('secret-123');
    });
  }

  it('shows a disabled loading state and swallows taps while pending', async () => {
    let resolveSignIn!: (result: SignInResult) => void;
    mockSignIn.mockImplementation(
      () =>
        new Promise<SignInResult>((resolve) => {
          resolveSignIn = resolve;
        }),
    );
    const tree = await renderLoginScreen();
    await fillValidInputs(tree.root);
    const submit = tree.root.findByProps({ testID: 'login-submit' });

    await act(async () => {
      submit.props.onPress();
      submit.props.onPress();
      submit.props.onPress();
    });

    expect(mockSignIn).toHaveBeenCalledTimes(1);
    expect(
      tree.root.findByProps({ children: strings.auth.signingIn }),
    ).toBeDefined();
    expect(submit.props.accessibilityState).toMatchObject({ disabled: true });

    await act(async () => {
      resolveSignIn({
        ok: true,
        role: 'user',
        sessionPersisted: true,
        sessionId: 'test-session-id',
      });
    });

    mockSession.isAuthenticated = true;
    mockSession.role = 'user';
    await act(async () => {
      tree.update(
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 0, bottom: 0, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 0, height: 0 },
          }}
        >
          <ThemeProvider colorScheme={'light'}>
            <LoginScreen />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role: 'user' },
    });
  });

  it('re-enables the button after a rejected attempt', async () => {
    mockSignIn.mockRejectedValueOnce(new Error('unexpected'));
    const tree = await renderLoginScreen();
    await fillValidInputs(tree.root);
    const submit = tree.root.findByProps({ testID: 'login-submit' });

    await act(async () => {
      submit.props.onPress();
    });

    expect(mockReplace).not.toHaveBeenCalled();
    expect(submit.props.accessibilityState).toMatchObject({ disabled: false });
    expect(
      tree.root.findByProps({ children: strings.auth.signIn }),
    ).toBeDefined();
  });

  it('surfaces a message when sign-in rejects unexpectedly', async () => {
    mockSignIn.mockRejectedValueOnce(new Error('network'));
    const tree = await renderLoginScreen();
    await fillValidInputs(tree.root);
    const submit = tree.root.findByProps({ testID: 'login-submit' });

    await act(async () => {
      submit.props.onPress();
    });

    const message = strings.auth.errors.unexpectedError;
    const rendered = tree.root
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(rendered).toContain(message);
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('LoginScreen theming & responsiveness', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSignIn.mockReset();
    mockDimensions.mockReturnValue({ width: 1280, height: 800 });
  });

  it('keeps brand surfaces constant while flipping page tokens in dark mode', async () => {
    const dark = getTheme('dark');
    const tree = await renderLoginScreen('dark');
    expect(dark.colors.authButton).toBe('#F5EDE2');
    expect(dark.colors.authButtonText).toBe('#25231F');

    const views = tree.root.findAllByType(View);
    const screenStyle = StyleSheet.flatten(views[0]!.props.style);
    expect(screenStyle.backgroundColor).toBe(dark.colors.surface);

    const header = headerView(tree);
    expect(StyleSheet.flatten(header.props.style).backgroundColor).toBe(
      '#ECA508',
    );

    const submit = tree.root.findByProps({ testID: 'login-submit' });
    const submitStyle = StyleSheet.flatten(
      typeof submit.props.style === 'function'
        ? submit.props.style({ pressed: false })
        : submit.props.style,
    );
    expect(submitStyle.backgroundColor).toBe(dark.colors.authButton);

    const label = tree.root.findByProps({ children: strings.auth.signIn });
    expect(StyleSheet.flatten(label.props.style).color).toBe(
      dark.colors.authButtonText,
    );
  });

  it('keeps the wordmark at the shared auth header size on narrow viewports', async () => {
    mockDimensions.mockReturnValue({ width: 480, height: 844 });
    const tree = await renderLoginScreen();

    const appName = tree.root.findByProps({
      children: strings.auth.appName,
    });
    expect(StyleSheet.flatten(appName.props.style).fontSize).toBe(
      theme.typography.size[28],
    );
  });

  it('styles the header with the verify-screen yellow and paddings instead of a fixed height', async () => {
    const wide = await renderLoginScreen();
    mockDimensions.mockReturnValue({ width: 480, height: 844 });
    const narrow = await renderLoginScreen();

    for (const tree of [wide, narrow]) {
      const header = headerView(tree);
      const headerStyle = StyleSheet.flatten(header.props.style);
      expect(headerStyle.backgroundColor).toBe('#ECA508');
      expect(headerStyle.height).toBeUndefined();
      expect(headerStyle.paddingTop).toBe(strings.styles.authHeader.paddingTop);
      expect(headerStyle.paddingBottom).toBe(
        strings.styles.authHeader.paddingBottom,
      );
      expect(
        StyleSheet.flatten(tree.root.findAllByType(View)[0]!.props.style).flex,
      ).toBe(1);
    }

    const form = wide.root.findByProps({ testID: 'login-form' });
    expect(StyleSheet.flatten(form.props.style).maxWidth).toBe(FORM_MAX_WIDTH);
  });

  it('uses charcoal button label text on amber in light mode', async () => {
    const tree = await renderLoginScreen('light');

    const label = tree.root.findByProps({ children: strings.auth.signIn });
    expect(StyleSheet.flatten(label.props.style).color).toBe(
      theme.colors.authButtonText,
    );
  });
});

describe('LoginScreen intro typography', () => {
  beforeEach(() => {
    mockDimensions.mockReturnValue({ width: 1280, height: 800 });
  });

  function findText(children: string) {
    return treeRoot().findByProps({ children });
  }

  let currentTree: renderer.ReactTestRenderer | null = null;
  function treeRoot() {
    return currentTree!.root;
  }

  it('styles the heading as a compact, wide-layout Fraunces title', async () => {
    currentTree = await renderLoginScreen('light');

    const style = StyleSheet.flatten(
      findText(strings.auth.welcomeTitle).props.style,
    );

    expect(style.fontFamily).toBe(theme.typography.family.display);
    expect(style.fontSize).toBe(theme.typography.size[28]);
    expect(style.lineHeight).toBe(theme.typography.lineHeight[28]);
    expect(style.color).toBe(theme.colors.heading);
    expect(style.textAlign).toBe('left');
  });

  it('sits the heading just below the header, left aligned with the fields', async () => {
    currentTree = await renderLoginScreen('light');

    const scroll = treeRoot().findByType(ScrollView);
    const contentStyle = StyleSheet.flatten(scroll.props.contentContainerStyle);

    expect(contentStyle.paddingTop).toBe(theme.spacing.xxl);
    expect(contentStyle.alignItems).toBe('center');
  });

  it('styles the subtitle as readable Outfit body text under the heading', async () => {
    currentTree = await renderLoginScreen('light');

    const style = StyleSheet.flatten(
      findText(strings.auth.welcomeSubtitle).props.style,
    );

    expect(style.fontFamily).toBe(theme.typography.family.regular);
    expect(style.fontSize).toBe(theme.typography.size[14]);
    expect(style.lineHeight).toBe(theme.typography.lineHeight[14]);
    expect(style.color).toBe(theme.colors.textSecondary);
    expect(style.marginTop).toBe(theme.spacing.sm);
    expect(style.textAlign).toBe('left');
  });

  it('keeps dark-mode intro text readable with themed grays', async () => {
    currentTree = await renderLoginScreen('dark');
    const dark = getTheme('dark');

    const titleStyle = StyleSheet.flatten(
      findText(strings.auth.welcomeTitle).props.style,
    );
    const subtitleStyle = StyleSheet.flatten(
      findText(strings.auth.welcomeSubtitle).props.style,
    );

    expect(titleStyle.color).toBe(dark.colors.heading);
    expect(subtitleStyle.color).toBe(dark.colors.textSecondary);
  });
});

describe('LoginScreen password-reset entry point', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockPush.mockClear();
    mockSignIn.mockReset();
  });

  it('renders the forgot-password prompt row under the register row', async () => {
    const tree = await renderLoginScreen();

    const texts = tree.root.findAllByType(Text);
    const renderedTexts = texts.map((node) => node.props.children);

    expect(renderedTexts).toContain(strings.auth.forgotPrompt);
    expect(renderedTexts).toContain(strings.auth.forgotAction);
  });

  it('pushes the forgot-password route when the reset action is tapped', async () => {
    const tree = await renderLoginScreen();

    const forgotAction = tree.root.findByProps({
      children: strings.auth.forgotAction,
    });
    let node = forgotAction.parent;
    while (node && typeof node.props.onPress !== 'function') {
      node = node.parent;
    }

    await act(async () => {
      node!.props.onPress();
    });

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/forgot-password');
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('session-expired notice (spec 010)', () => {
  it('shows the centralized expired-session notice when flagged', async () => {
    const tree = await renderLoginScreen('light', { sessionExpired: true });

    const banner = tree.root.findByProps({
      testID: 'session-expired-notice',
    });
    const texts = banner.findAllByType(Text);
    expect(texts[0]?.props.children).toBe(strings.auth.sessionExpiredNotice);
  });

  it('hides the notice for ordinary visits and member-initiated sign-outs', async () => {
    const tree = await renderLoginScreen('light');

    expect(
      tree.root.findAllByProps({ testID: 'session-expired-notice' }),
    ).toHaveLength(0);
  });

  it('styles the notice from theme tokens in both modes', async () => {
    for (const mode of ['light', 'dark'] as const) {
      const tree = await renderLoginScreen(mode, { sessionExpired: true });
      const banner = tree.root.findByProps({
        testID: 'session-expired-notice',
      });
      const style = StyleSheet.flatten(banner.props.style);
      expect(style.backgroundColor).toBe(getTheme(mode).colors.badgeTint);
    }
  });
});

describe('LoginScreen keyboard navigation', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSignIn.mockReset();
  });

  it('sets returnKeyType="next" on the email field to move focus to password', async () => {
    const tree = await renderLoginScreen();
    const inputs = textInputs(tree.root);

    expect(inputs[0]!.props.returnKeyType).toBe('next');
  });

  it('sets returnKeyType="done" on the password field', async () => {
    const tree = await renderLoginScreen();
    const inputs = textInputs(tree.root);

    expect(inputs[1]!.props.returnKeyType).toBe('done');
  });

  it('wires onSubmitEditing on the password field to trigger handleSubmit', async () => {
    mockSignIn.mockResolvedValue({
      ok: true,
      role: 'user',
      sessionPersisted: true,
    });
    mockSession.isAuthenticated = true;
    mockSession.role = 'user';
    const tree = await renderLoginScreen();
    const inputs = textInputs(tree.root);

    expect(typeof inputs[1]!.props.onSubmitEditing).toBe('function');
  });
});
