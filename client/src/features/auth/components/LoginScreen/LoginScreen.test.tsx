import { act } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import renderer from 'react-test-renderer';
import { router } from 'expo-router';
import strings from '../../../../constants/strings.json';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { radius } from '../../../../theme/radius';
import { signIn } from '../../services/authService';
import type { SignInResult } from '../../types';
import { LoginScreen } from './LoginScreen';

jest.mock('expo-router', () => ({
  router: {
    replace: jest.fn(),
  },
}));

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('../../services/authService', () => ({
  SIGN_IN_LATENCY_MS: 500,
  signIn: jest.fn(),
}));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 1280, height: 800 })),
}));

const mockReplace = router.replace as jest.Mock;
const mockSignIn = signIn as jest.Mock;
const mockDimensions = useWindowDimensions as jest.Mock;

const theme = getTheme('light');

async function renderLoginScreen(colorScheme: 'light' | 'dark' = 'light') {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={colorScheme}>
        <LoginScreen />
      </ThemeProvider>,
    );
  });
  return tree;
}

function textInputs(root: renderer.ReactTestInstance) {
  return root.findAllByType(TextInput);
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

describe('LoginScreen', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSignIn.mockReset();
  });

  it('renders the white bold app name on the brand header', async () => {
    const tree = await renderLoginScreen();

    const appName = tree.root.findByProps({ children: strings.auth.appName });
    const style = StyleSheet.flatten(appName.props.style);

    expect(style.color).toBe(theme.palette.white);
    expect(style.fontFamily).toBe(theme.fonts.extrabold);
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
    expect(inputs[0]!.props.keyboardType).toBe('email-address');
    expect(inputs[0]!.props.placeholder).toBe(strings.auth.emailPlaceholder);
  });

  it('renders a masked password field and the sign-in action', async () => {
    const tree = await renderLoginScreen();
    const inputs = textInputs(tree.root);

    expect(inputs[1]!.props.secureTextEntry).toBe(true);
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

    expect(style.backgroundColor).toBe(theme.colors.accent);
    expect(style.borderRadius).toBe(radius.field);
    expect(style.height).toBe(64);
  });

  it('navigates to the menu with the user role after a successful sign-in', async () => {
    mockSignIn.mockResolvedValue({ ok: true, role: 'user' });
    const tree = await renderLoginScreen();

    await submitWith(tree.root, 'chaitanya@everest.engineering');

    expect(mockSignIn).toHaveBeenCalledWith(
      'chaitanya@everest.engineering',
      'whatever-non-empty',
    );
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role: 'user' },
    });
  });

  it('navigates to the menu with the chef role for any other valid email', async () => {
    mockSignIn.mockResolvedValue({ ok: true, role: 'chef' });
    const tree = await renderLoginScreen();

    await submitWith(tree.root, 'chef@gmail.com');

    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role: 'chef' },
    });
  });
});

describe('LoginScreen validation UX', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSignIn.mockReset();
  });

  it.each([
    ['', '', 'emailRequired'],
    ['chef@gmail.com', '', 'passwordRequired'],
    ['chaitanya@', 'secret-123', 'emailInvalid'],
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

      expect(tree.root.findByProps({ children: message })).toBeDefined();
      expect(mockReplace).not.toHaveBeenCalled();
    },
  );

  it('lets a corrected resubmission navigate to the menu', async () => {
    mockSignIn
      .mockResolvedValueOnce({ ok: false, error: 'passwordRequired' })
      .mockResolvedValueOnce({ ok: true, role: 'user' });
    const tree = await renderLoginScreen();
    const [emailInput, passwordInput] = textInputs(tree.root);
    const submit = tree.root.findByProps({ testID: 'login-submit' });

    await act(async () => {
      submit.props.onPress();
    });

    expect(mockReplace).not.toHaveBeenCalled();
    expect(
      tree.root.findByProps({
        children: strings.auth.errors.passwordRequired,
      }),
    ).toBeDefined();

    await act(async () => {
      emailInput!.props.onChangeText('chaitanya@everest.engineering');
      passwordInput!.props.onChangeText('secret-123');
      submit.props.onPress();
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/menu',
      params: { role: 'user' },
    });
    const rendered = tree.root
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(rendered).not.toContain(strings.auth.errors.passwordRequired);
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
      resolveSignIn({ ok: true, role: 'user' });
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

    const views = tree.root.findAllByType(View);
    const screenStyle = StyleSheet.flatten(views[0]!.props.style);
    expect(screenStyle.backgroundColor).toBe(dark.colors.surface);

    let node: renderer.ReactTestInstance | null = tree.root.findByProps({
      children: strings.auth.appName,
    });
    while (
      node &&
      StyleSheet.flatten(node.props.style)?.backgroundColor !==
        dark.colors.accent
    ) {
      node = node.parent;
    }
    expect(node).toBeTruthy();

    const submit = tree.root.findByProps({ testID: 'login-submit' });
    const submitStyle = StyleSheet.flatten(
      typeof submit.props.style === 'function'
        ? submit.props.style({ pressed: false })
        : submit.props.style,
    );
    expect(submitStyle.backgroundColor).toBe(dark.colors.accent);

    const label = tree.root.findByProps({ children: strings.auth.signIn });
    expect(StyleSheet.flatten(label.props.style).color).toBe(
      theme.palette.white,
    );
  });

  it('compacts the header and title on narrow viewports', async () => {
    mockDimensions.mockReturnValue({ width: 480, height: 844 });
    const tree = await renderLoginScreen();

    const header = tree.root.findByProps({ testID: 'login-header' });
    const headerStyle = StyleSheet.flatten(header.props.style);
    expect(headerStyle.height).toBe(240);

    const appName = tree.root.findByProps({
      children: strings.auth.appName,
    });
    expect(StyleSheet.flatten(appName.props.style).fontSize).toBe(26);
  });

  it('uses the tall header and capped form width on wide viewports', async () => {
    const tree = await renderLoginScreen();

    const header = tree.root.findByProps({ testID: 'login-header' });
    const headerStyle = StyleSheet.flatten(header.props.style);
    expect(headerStyle.height).toBe(310);

    const form = tree.root.findByProps({ testID: 'login-form' });
    const formStyle = StyleSheet.flatten(form.props.style);
    expect(formStyle.maxWidth).toBe(580);
  });

  it('keeps the button label white in light mode too', async () => {
    const tree = await renderLoginScreen('light');

    const label = tree.root.findByProps({ children: strings.auth.signIn });
    expect(StyleSheet.flatten(label.props.style).color).toBe(
      theme.palette.white,
    );
  });
});
