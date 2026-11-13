import { act } from 'react';
import { Text, TextInput } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type {
  ForgotPasswordState,
  ForgotPasswordFailureKind,
} from '../../types';
import type { ValidationMessageKey } from '../../../../types';
import { ForgotPasswordScreen } from './ForgotPasswordScreen';

const mockUseForgotPassword = jest.fn();
const mockReplace = jest.fn();

jest.mock('../../hooks/useForgotPassword', () => ({
  useForgotPassword: (...args: unknown[]) => mockUseForgotPassword(...args),
}));

jest.mock('expo-router', () => ({
  router: {
    replace: (path: string) => mockReplace(path),
    push: jest.fn(),
  },
}));

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

interface HookReturnShape {
  email: string;
  onEmailChange: jest.Mock;
  fieldErrorKey?: ValidationMessageKey;
  state: ForgotPasswordState;
  submit: jest.Mock;
}

function makeHookReturn(
  overrides: Partial<HookReturnShape> = {},
): HookReturnShape {
  return {
    email: '',
    onEmailChange: jest.fn(),
    fieldErrorKey: undefined,
    state: { kind: 'idle' },
    submit: jest.fn(() => Promise.resolve()),
    ...overrides,
  };
}

beforeEach(() => {
  mockUseForgotPassword.mockReset();
  mockUseForgotPassword.mockImplementation(() => makeHookReturn());
  mockReplace.mockClear();
});

async function renderScreen(): Promise<renderer.ReactTestInstance> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider colorScheme={null}>
          <ForgotPasswordScreen />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree.root;
}

function findText(root: renderer.ReactTestInstance, value: string): void {
  expect(root.findByProps({ children: value })).toBeTruthy();
}

function findPressableWithLabel(
  root: renderer.ReactTestInstance,
  label: string,
): ReactTestInstance {
  const title = root.findByProps({ children: label });
  let node = title.parent;
  while (node && typeof node.props.onPress !== 'function') {
    node = node.parent;
  }
  expect(node).toBeTruthy();
  return node!;
}

describe('ForgotPasswordScreen', () => {
  it('renders the forgot-password heading and subtitle', async () => {
    const root = await renderScreen();

    findText(root, strings.auth.passwordReset.forgotTitle);
    findText(root, strings.auth.passwordReset.forgotSubtitle);
  });

  it('binds the email input to hook state', async () => {
    const onEmailChange = jest.fn();
    mockUseForgotPassword.mockImplementation(() =>
      makeHookReturn({
        email: 'alice@everest.engineering',
        onEmailChange,
      }),
    );
    const root = await renderScreen();

    const input = root.findByProps({
      accessibilityLabel: strings.auth.passwordReset.emailLabel,
    });
    expect(input.props.value).toBe('alice@everest.engineering');

    await act(async () => {
      input.props.onChangeText('bump');
    });

    expect(onEmailChange).toHaveBeenCalledWith('bump');
  });

  it('shows a mapped inline error for validation keys', async () => {
    mockUseForgotPassword.mockImplementation(() =>
      makeHookReturn({ fieldErrorKey: 'errorWrongDomain' }),
    );

    const root = await renderScreen();

    findText(root, strings.auth.passwordReset.everestOnly);
  });

  it('submits via the primary button and shows its resting label', async () => {
    const submit = jest.fn(() => Promise.resolve());
    mockUseForgotPassword.mockImplementation(() =>
      makeHookReturn({ email: 'alice@everest.engineering', submit }),
    );
    const root = await renderScreen();

    const button = findPressableWithLabel(
      root,
      strings.auth.passwordReset.sendRequest,
    );
    await act(async () => {
      button.props.onPress();
    });

    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('disables the button while sending and shows the busy label', async () => {
    mockUseForgotPassword.mockImplementation(() =>
      makeHookReturn({ state: { kind: 'sending' } }),
    );

    const root = await renderScreen();
    const button = findPressableWithLabel(
      root,
      strings.auth.passwordReset.sendingRequest,
    );

    expect(button.props.disabled).toBe(true);
  });

  it.each([
    ['noAccount', strings.auth.passwordReset.noAccount],
    ['transient', strings.auth.passwordReset.requestFailed],
  ] as const)(
    'renders %s failure copy without leaving the form',
    async (reason: ForgotPasswordFailureKind, expectedCopy: string) => {
      mockUseForgotPassword.mockImplementation(() =>
        makeHookReturn({ state: { kind: 'failed', reason } }),
      );

      const root = await renderScreen();

      findText(root, expectedCopy);
      findText(root, strings.auth.passwordReset.sendRequest);
      expect(mockReplace).not.toHaveBeenCalled();
    },
  );

  it('shows no failure copy while idle', async () => {
    const root = await renderScreen();

    const renderedTexts = root
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(renderedTexts).not.toContain(strings.auth.passwordReset.noAccount);
    expect(renderedTexts).not.toContain(
      strings.auth.passwordReset.requestFailed,
    );
  });

  it('stays on the confirmed view after sending without auto-navigating', async () => {
    mockUseForgotPassword.mockImplementation(() =>
      makeHookReturn({ state: { kind: 'sent' } }),
    );

    const root = await renderScreen();

    findText(root, strings.auth.passwordReset.sentTitle);
    findText(root, strings.auth.passwordReset.sentBody);
    expect(mockReplace).not.toHaveBeenCalled();
    expect(
      root.findAllByProps({ testID: 'forgot-back-to-login' }).length,
    ).toBeGreaterThan(0);
    expect(
      root.findAllByProps({ testID: 'forgot-back-to-sign-in' }),
    ).toHaveLength(0);
    expect(
      root.findAllByProps({
        accessibilityLabel: strings.auth.passwordReset.emailLabel,
      }),
    ).toHaveLength(0);
  });

  it('returns to sign in only when the user taps back', async () => {
    mockUseForgotPassword.mockImplementation(() =>
      makeHookReturn({ state: { kind: 'sent' } }),
    );

    const root = await renderScreen();
    const backButton = root.findByProps({
      testID: 'forgot-back-to-login',
    });

    await act(async () => {
      backButton.props.onPress();
    });

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  });

  it('never renders a raw password input on this screen', async () => {
    const root = await renderScreen();

    expect(root.findAllByType(TextInput)).toHaveLength(1);
    expect(root.findAllByProps({ secureTextEntry: true })).toHaveLength(0);
  });
});

describe('ForgotPasswordScreen failure recovery', () => {
  it.each([
    ['noAccount', strings.auth.passwordReset.noAccount],
    ['transient', strings.auth.passwordReset.requestFailed],
  ] as const)(
    'keeps %s retry available with the send button re-enabled',
    async (reason, expectedCopy) => {
      const submit = jest.fn(() => Promise.resolve());
      mockUseForgotPassword.mockImplementationOnce(() =>
        makeHookReturn({ state: { kind: 'failed', reason }, submit }),
      );

      const root = await renderScreen();

      findText(root, expectedCopy);
      const button = findPressableWithLabel(
        root,
        strings.auth.passwordReset.sendRequest,
      );
      expect(button.props.disabled).toBeFalsy();

      await act(async () => {
        button.props.onPress();
      });
      expect(submit).toHaveBeenCalledTimes(1);
    },
  );
});
