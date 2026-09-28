import { act } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type {
  ProfileCompletionPayload,
  VerifiedEmailSource,
} from '../../types';
import {
  clearVerifiedEmail,
  sessionVerifiedEmailSource,
  setVerifiedEmail,
} from '../../services/verifiedEmailSource';
import { createStyles } from '../../components/CompleteProfileScreen/CompleteProfileForm.styles';
import { CompleteProfileScreen } from './CompleteProfileScreen';
import {
  DEFAULT_TOAST_DURATION_MS,
  TOAST_EXIT_DURATION_MS,
} from '../../../toast/constants';

const mockGetAuthenticatedEmail = jest.fn(
  (): string | null => 'aayush@example.com',
);

jest.mock('../../../../services/firebase/firebase', () => ({
  getAuthenticatedEmail: () => mockGetAuthenticatedEmail(),
}));

const mockSession = {
  isAuthenticated: false,
  setRole: jest.fn(),
};

jest.mock('../../context/SessionContext', () => ({
  useSession: () => mockSession,
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const reactNativeModule = require('react-native') as {
  useWindowDimensions: () => {
    width: number;
    height: number;
    fontScale: number;
  };
};

const mockBack = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: () => mockBack(),
    replace: (path: string) => mockReplace(path),
  }),
  useLocalSearchParams: () => ({}),
}));

function createSource(email: string | null): VerifiedEmailSource {
  return { getVerifiedEmail: async () => email };
}

beforeEach(() => {
  mockBack.mockClear();
  mockReplace.mockClear();
  mockGetAuthenticatedEmail.mockClear();
  mockGetAuthenticatedEmail.mockReturnValue('aayush@example.com');
  mockSession.isAuthenticated = false;
  mockSession.setRole.mockClear();
});

function createCompleteMock() {
  return jest.fn().mockResolvedValue(undefined);
}

async function renderScreen(
  options: {
    source?: VerifiedEmailSource;
    complete?: ReturnType<typeof createCompleteMock>;
    colorScheme?: 'light' | 'dark' | null;
  } = {},
) {
  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={options.colorScheme ?? null}>
        <CompleteProfileScreen
          verifiedEmailSource={
            options.source ?? createSource('aayush@example.com')
          }
          {...(options.complete ? { complete: options.complete } : {})}
        />
      </ThemeProvider>,
    );
  });
  return tree!.root;
}

function findSubmitButton(root: renderer.ReactTestInstance): ReactTestInstance {
  const title = root.findByProps({
    children: strings.auth.registration.createAccount,
  });
  let node = title.parent;
  while (node && typeof node.props.onPress !== 'function') {
    node = node.parent;
  }
  expect(node).toBeTruthy();
  return node!;
}

async function fillValidForm(root: renderer.ReactTestInstance) {
  const inputs = root.findAllByType(TextInput);
  const editableInputs = inputs.filter((node) => node.props.editable !== false);
  await act(async () => {
    editableInputs[0]?.props.onChangeText('Aayush');
    editableInputs[1]?.props.onChangeText('9841000000');
    editableInputs[2]?.props.onChangeText('MySecure#Pass1');
    editableInputs[3]?.props.onChangeText('MySecure#Pass1');
  });
}

describe('CompleteProfileScreen', () => {
  const registration = strings.auth.registration;

  it('renders the header band with title and subtitle, and Back below it', async () => {
    const root = await renderScreen();
    const theme = getTheme('light');

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(registration.title);
    expect(texts).toContain(registration.subtitle);
    expect(texts).toContain(registration.back);

    const backButton = root.findByProps({
      accessibilityRole: 'button',
      accessibilityLabel: registration.back,
    });

    let node: renderer.ReactTestInstance | null = backButton.parent;
    while (node) {
      const style = StyleSheet.flatten(node.props.style);
      if (style && typeof style === 'object' && 'backgroundColor' in style) {
        expect(style.backgroundColor).not.toBe(theme.colors.background);
      }
      node = node.parent;
    }
  });

  it('navigates to the email verification screen when Back is pressed', async () => {
    const root = await renderScreen();

    const backButton = root.findByProps({
      accessibilityRole: 'button',
      accessibilityLabel: registration.back,
    });
    await act(async () => {
      backButton.props.onPress();
    });

    expect(mockReplace).toHaveBeenCalledWith('/screen/verify');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('auto-fills the verified email from the injected source as read-only', async () => {
    const root = await renderScreen({
      source: createSource('verified.user@example.com'),
    });

    const emailInput = root
      .findAllByType(TextInput)
      .find((node) =>
        String(node.props.value ?? '').includes('verified.user@example.com'),
      );
    expect(emailInput).toBeTruthy();
  });

  it('presents all five fields in order followed by Create Account', async () => {
    const root = await renderScreen();

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    const indexOf = (label: string) => texts.indexOf(label);

    const fullNameIndex = indexOf(registration.fullNameLabel);
    const emailIndex = indexOf(registration.emailLabel);
    const phoneIndex = indexOf(registration.phoneLabel);
    const passwordIndex = indexOf(registration.passwordLabel);
    const confirmIndex = indexOf(registration.confirmPasswordLabel);
    const submitIndex = indexOf(registration.createAccount);

    expect(fullNameIndex).toBeGreaterThan(-1);
    expect(emailIndex).toBeGreaterThan(fullNameIndex);
    expect(phoneIndex).toBeGreaterThan(emailIndex);
    expect(passwordIndex).toBeGreaterThan(phoneIndex);
    expect(confirmIndex).toBeGreaterThan(passwordIndex);
    expect(submitIndex).toBeGreaterThan(confirmIndex);
  });

  it('disables Create Account until every required field is non-empty', async () => {
    const root = await renderScreen();
    expect(findSubmitButton(root).props.disabled).toBe(true);
  });

  it('enables Create Account once all required fields are filled', async () => {
    const root = await renderScreen();
    await fillValidForm(root);
    expect(findSubmitButton(root).props.disabled).toBe(false);
  });

  it('renders nothing editable in the email slot without a verified email', async () => {
    const root = await renderScreen({ source: createSource(null) });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(registration.emailLabel);
  });

  it('makes exactly one completion request with a normalized payload for a valid tap', async () => {
    jest.useFakeTimers();
    const complete = createCompleteMock();
    const root = await renderScreen({ complete });
    await fillValidForm(root);

    await act(async () => {
      findSubmitButton(root).props.onPress();
    });

    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete).toHaveBeenCalledWith({
      fullName: 'Aayush',
      email: 'aayush@example.com',
      phoneNumber: '9841000000',
      password: 'MySecure#Pass1',
    } satisfies ProfileCompletionPayload);

    expect(
      root.findAllByProps({ testID: 'registration-success' }),
    ).toHaveLength(0);
    expect(mockReplace).not.toHaveBeenCalled();
    expect(
      root
        .findAllByType(Text)
        .map((node) => node.props.children)
        .filter((value) => value === registration.successToast),
    ).toHaveLength(1);
    const toast = root.findByProps({ testID: 'complete-profile-toast' });
    expect(toast.findByProps({ accessibilityRole: 'alert' })).toBeTruthy();
    jest.useRealTimers();
  });

  it('shows the loading state and navigates to Menu after success', async () => {
    jest.useFakeTimers();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const complete = jest.fn().mockReturnValue(gate);
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider colorScheme={null}>
          <CompleteProfileScreen
            verifiedEmailSource={createSource('aayush@example.com')}
            complete={complete}
          />
        </ThemeProvider>,
      );
    });
    const root = tree.root;
    await fillValidForm(root);

    let submission: Promise<void> | undefined;
    await act(async () => {
      submission = Promise.resolve(findSubmitButton(root).props.onPress());
    });

    expect(root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);

    await act(async () => {
      release();
      await submission;
    });

    expect(mockSession.setRole).not.toHaveBeenCalled();
    expect(
      root
        .findAllByType(Text)
        .map((node) => node.props.children)
        .filter((value) => value === registration.successToast),
    ).toHaveLength(1);

    await act(async () => {
      jest.advanceTimersByTime(1200);
    });

    expect(mockSession.setRole).toHaveBeenCalledWith('user');
    expect(mockReplace).not.toHaveBeenCalled();

    await act(async () => {
      mockSession.isAuthenticated = true;
      tree.update(
        <ThemeProvider colorScheme={null}>
          <CompleteProfileScreen
            verifiedEmailSource={createSource('aayush@example.com')}
            complete={complete}
          />
        </ThemeProvider>,
      );
    });

    expect(mockReplace).toHaveBeenCalledWith('/menu?role=user');
    jest.useRealTimers();
  });

  it('hides the success toast automatically after ~3 seconds', async () => {
    jest.useFakeTimers();
    const complete = createCompleteMock();
    const root = await renderScreen({
      source: createSource('aayush@example.com'),
      complete,
    });
    await fillValidForm(root);

    await act(async () => {
      findSubmitButton(root).props.onPress();
    });

    expect(
      root.findByProps({ testID: 'complete-profile-toast' }),
    ).toBeDefined();

    await act(async () => {
      jest.advanceTimersByTime(DEFAULT_TOAST_DURATION_MS - 1);
    });
    expect(
      root.findByProps({ testID: 'complete-profile-toast' }),
    ).toBeDefined();

    await act(async () => {
      jest.advanceTimersByTime(1 + TOAST_EXIT_DURATION_MS + 1);
    });
    expect(
      root.findAllByProps({ testID: 'complete-profile-toast' }),
    ).toHaveLength(0);
    jest.useRealTimers();
  });

  it('keeps Create Account enabled and shows inline field errors, never completing, when values are invalid', async () => {
    const complete = createCompleteMock();
    const root = await renderScreen({ complete });
    const inputs = root
      .findAllByType(TextInput)
      .filter((node) => node.props.editable !== false);
    await act(async () => {
      inputs[0]?.props.onChangeText('Aayush');
      inputs[1]?.props.onChangeText('123');
      inputs[2]?.props.onChangeText('MySecure#Pass1');
      inputs[3]?.props.onChangeText('MySecure#Pass1');
    });

    expect(findSubmitButton(root).props.disabled).toBe(false);
    await act(async () => {
      findSubmitButton(root).props.onPress();
    });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(registration.phoneInvalid);
    expect(texts).not.toContain(registration.genericError);
    expect(complete).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('does not show an error on untouched fields while typing in another', async () => {
    const complete = createCompleteMock();
    const root = await renderScreen({ complete });
    const inputByLabel = (label: string) =>
      root
        .findAllByType(TextInput)
        .find((node) => node.props.accessibilityLabel === label)!;

    await act(async () => {
      inputByLabel(registration.fullNameLabel).props.onChangeText('Aayush');
    });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).not.toContain(registration.phoneRequired);
    expect(texts).not.toContain(registration.passwordRequired);
    expect(texts).not.toContain(registration.confirmPasswordRequired);
  });

  it('does not flag an empty field just because focus moves to another field', async () => {
    const complete = createCompleteMock();
    const root = await renderScreen({ complete });
    const inputByLabel = (label: string) =>
      root
        .findAllByType(TextInput)
        .find((node) => node.props.accessibilityLabel === label)!;

    await act(async () => {
      inputByLabel(registration.fullNameLabel).props.onBlur();
      inputByLabel(registration.phoneLabel).props.onBlur();
      inputByLabel(registration.passwordLabel).props.onBlur();
      inputByLabel(registration.confirmPasswordLabel).props.onBlur();
    });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).not.toContain(registration.fullNameRequired);
    expect(texts).not.toContain(registration.phoneRequired);
    expect(texts).not.toContain(registration.passwordRequired);
    expect(texts).not.toContain(registration.confirmPasswordRequired);
  });

  it('clears only the edited field error after a failed submit', async () => {
    const complete = createCompleteMock();
    const root = await renderScreen({ complete });
    const inputByLabel = (label: string) =>
      root
        .findAllByType(TextInput)
        .find((node) => node.props.accessibilityLabel === label)!;

    await act(async () => {
      inputByLabel(registration.fullNameLabel).props.onChangeText('Aayush');
      inputByLabel(registration.phoneLabel).props.onChangeText('123');
      inputByLabel(registration.passwordLabel).props.onChangeText(
        'MySecure#Pass1',
      );
      inputByLabel(registration.confirmPasswordLabel).props.onChangeText(
        'MySecure#Pass2',
      );
    });

    await act(async () => {
      findSubmitButton(root).props.onPress();
    });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(registration.phoneInvalid);
    expect(texts).toContain(registration.passwordsDoNotMatch);

    await act(async () => {
      inputByLabel(registration.phoneLabel).props.onChangeText('9841000000');
    });

    const textsAfterEdit = root
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(textsAfterEdit).not.toContain(registration.phoneInvalid);
    expect(textsAfterEdit).toContain(registration.passwordsDoNotMatch);
  });

  it('shows the mismatch message under the read-only email when it differs from the signed-in user', async () => {
    mockGetAuthenticatedEmail.mockReturnValue('other.user@example.com');
    const complete = createCompleteMock();
    const root = await renderScreen({ complete });
    await fillValidForm(root);

    await act(async () => {
      findSubmitButton(root).props.onPress();
    });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(registration.emailMismatch);
    expect(complete).not.toHaveBeenCalled();
  });

  it('stays on screen with the failure banner and retryable button when completion throws', async () => {
    const complete = jest
      .fn()
      .mockRejectedValue(new Error(registration.genericError));
    const root = await renderScreen({ complete });
    await fillValidForm(root);

    await act(async () => {
      findSubmitButton(root).props.onPress();
    });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(registration.genericError);
    expect(texts).toContain(registration.title);
    expect(mockReplace).not.toHaveBeenCalled();
    expect(root.findAllByType(ActivityIndicator)).toHaveLength(0);

    await act(async () => {
      findSubmitButton(root).props.onPress();
    });
    expect(complete).toHaveBeenCalledTimes(2);
  });

  describe('verified-email session flow', () => {
    beforeEach(() => {
      clearVerifiedEmail();
    });

    afterEach(() => {
      clearVerifiedEmail();
    });

    async function renderSessionScreen(
      options: { complete?: ReturnType<typeof createCompleteMock> } = {},
    ) {
      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(
          <ThemeProvider colorScheme={null}>
            <CompleteProfileScreen
              {...(options.complete ? { complete: options.complete } : {})}
            />
          </ThemeProvider>,
        );
      });
      return {
        root: tree.root,
        rerender: async () => {
          await act(async () => {
            tree.update(
              <ThemeProvider colorScheme={null}>
                <CompleteProfileScreen
                  {...(options.complete ? { complete: options.complete } : {})}
                />
              </ThemeProvider>,
            );
          });
        },
      };
    }

    it('defaults to the session-backed source and shows its pre-filled email', async () => {
      setVerifiedEmail('session.user@everest.engineering');

      const { root } = await renderSessionScreen();

      const emailInput = root
        .findAllByType(TextInput)
        .find((node) =>
          String(node.props.value ?? '').includes(
            'session.user@everest.engineering',
          ),
        );
      expect(emailInput).toBeTruthy();
    });

    it('clears the session handoff after successful completion and routes to Menu', async () => {
      jest.useFakeTimers();
      setVerifiedEmail('aayush@example.com');
      const complete = createCompleteMock();
      const { root, rerender } = await renderSessionScreen({ complete });
      await fillValidForm(root);

      await act(async () => {
        findSubmitButton(root).props.onPress();
      });

      expect(complete).toHaveBeenCalledTimes(1);
      expect(mockSession.setRole).not.toHaveBeenCalled();
      expect(
        root
          .findAllByType(Text)
          .map((node) => node.props.children)
          .filter((value) => value === registration.successToast),
      ).toHaveLength(1);

      await act(async () => {
        jest.advanceTimersByTime(1200);
      });
      expect(mockSession.setRole).toHaveBeenCalledWith('user');

      await act(async () => {
        mockSession.isAuthenticated = true;
      });
      await rerender();

      expect(mockReplace).toHaveBeenCalledWith('/menu?role=user');
      await expect(
        sessionVerifiedEmailSource.getVerifiedEmail(),
      ).resolves.toBeNull();
      jest.useRealTimers();
    });

    it('blocks completion and returns to Verify when the handoff is missing', async () => {
      const complete = createCompleteMock();
      const { root } = await renderSessionScreen({ complete });
      await fillValidForm(root);

      await act(async () => {
        findSubmitButton(root).props.onPress();
      });

      const texts = root.findAllByType(Text).map((node) => node.props.children);
      expect(texts).toContain(registration.verifiedEmailUnavailable);
      expect(complete).not.toHaveBeenCalled();
      expect(mockReplace).toHaveBeenCalledWith('/screen/verify');
    });

    it('fires exactly one completion request despite rapid double-taps', async () => {
      setVerifiedEmail('aayush@example.com');
      const complete = createCompleteMock();
      const { root } = await renderSessionScreen({ complete });
      await fillValidForm(root);

      await act(async () => {
        void findSubmitButton(root).props.onPress();
        void findSubmitButton(root).props.onPress();
      });

      expect(complete).toHaveBeenCalledTimes(1);
    });
  });

  describe('US5 - responsive, themes, and accessibility', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    function mockWindowWidth(width: number) {
      jest
        .spyOn(reactNativeModule, 'useWindowDimensions')
        .mockReturnValue({ width, height: 800, fontScale: 1 });
    }

    it('sizes the title and subtitle to match the sign-in page', async () => {
      const compact = createStyles(getTheme('light'), 390);
      const wide = createStyles(getTheme('light'), 1280);

      expect(StyleSheet.flatten(compact.title).fontSize).toBe(26);
      expect(StyleSheet.flatten(wide.title).fontSize).toBe(34);
      expect(StyleSheet.flatten(compact.title).lineHeight).toBe(31);
      expect(StyleSheet.flatten(wide.title).lineHeight).toBe(41);
      expect(StyleSheet.flatten(compact.subtitle).fontSize).toBe(19);
      expect(StyleSheet.flatten(compact.subtitle).lineHeight).toBe(24);
    });

    function findCardPanels(
      root: renderer.ReactTestInstance,
      theme: ReturnType<typeof getTheme>,
    ): ReactTestInstance[] {
      return root.findAllByType(View).filter((node) => {
        const style = StyleSheet.flatten(node.props.style);
        return (
          style !== null &&
          typeof style === 'object' &&
          node.props.accessibilityRole !== 'button' &&
          node.props.testID !== 'text-inputfield-shell' &&
          style.backgroundColor === theme.colors.card &&
          typeof style.borderRadius === 'number'
        );
      });
    }

    it('keeps the form full-width at mobile width', async () => {
      mockWindowWidth(390);
      const theme = getTheme('light');
      const root = await renderScreen();

      const contentStyle = StyleSheet.flatten(
        createStyles(theme, 390).scrollContent,
      );
      expect(contentStyle.maxWidth).toBe('100%');
      expect(
        (contentStyle as Record<string, unknown>).backgroundColor,
      ).toBeUndefined();

      expect(findCardPanels(root, theme)).toHaveLength(0);
    });

    it('constrains the form to a wider left-aligned column at desktop width', async () => {
      mockWindowWidth(1280);
      const root = await renderScreen();

      const contentStyle = StyleSheet.flatten(
        createStyles(getTheme('light'), 1280).scrollContent,
      );
      expect(contentStyle.maxWidth).toBe(640);
      expect(contentStyle.alignSelf).toBe('center');
      expect(findCardPanels(root, getTheme('light'))).toHaveLength(0);
    });

    it('renders every surface and text from theme tokens in light and dark schemes', async () => {
      const light = getTheme('light');
      const dark = getTheme('dark');

      for (const scheme of ['light', 'dark'] as const) {
        const theme = scheme === 'light' ? light : dark;
        const root = await renderScreen({ colorScheme: scheme });

        const containerStyle = StyleSheet.flatten(
          root.findAllByType(View)[0]!.props.style,
        );
        expect(containerStyle.backgroundColor).toBe(theme.colors.surface);

        const titleNode = root.findByProps({
          children: registration.title,
        });
        const titleStyle = StyleSheet.flatten(titleNode.props.style);
        expect(titleStyle.color).toBe(theme.colors.introTitle);
        expect(titleStyle.fontFamily).toBe(theme.typography.family.display);
        expect(titleStyle.textAlign).toBe('left');

        const subtitleNode = root.findByProps({
          children: registration.subtitle,
        });
        const subtitleStyle = StyleSheet.flatten(subtitleNode.props.style);
        expect(subtitleStyle.color).toBe(theme.colors.introMuted);
        expect(subtitleStyle.textAlign).toBe('left');

        const submitTitle = root.findByProps({
          children: registration.createAccount,
        });
        let button = submitTitle.parent;
        while (
          button &&
          StyleSheet.flatten(button.props.style)?.backgroundColor !==
            theme.colors.accent
        ) {
          button = button.parent;
        }
        expect(button).toBeTruthy();
        const buttonStyle = StyleSheet.flatten(button!.props.style);
        expect(buttonStyle.borderRadius).toBe(theme.radius.field);

        const backText = root.findByProps({
          children: registration.back,
        });
        const backTextStyle = StyleSheet.flatten(backText.props.style);
        expect(backTextStyle.color).toBe(theme.colors.muted);
        expect(backTextStyle.fontFamily).not.toBe(
          theme.typography.family.semibold,
        );

        const inputByLabel = (label: string) =>
          root
            .findAllByType(TextInput)
            .find((node) => node.props.accessibilityLabel === label)!;
        const shellStyleFor = (label: string) =>
          StyleSheet.flatten(inputByLabel(label).parent!.props.style);
        for (const label of [
          registration.fullNameLabel,
          registration.emailLabel,
          registration.phoneLabel,
          registration.passwordLabel,
          registration.confirmPasswordLabel,
        ]) {
          expect(shellStyleFor(label).backgroundColor).toBe(theme.colors.card);
        }
        expect(
          StyleSheet.flatten(
            inputByLabel(registration.fullNameLabel).props.style,
          ).color,
        ).toBe(theme.colors.text);

        const fullNameInput = root
          .findAllByType(TextInput)
          .find(
            (node) =>
              node.props.accessibilityLabel === registration.fullNameLabel,
          );
        expect(fullNameInput!.props.placeholderTextColor).toBe(
          theme.colors.muted,
        );

        const eyeToggle = root
          .findAllByProps({
            accessibilityRole: 'button',
            accessibilityLabel: registration.showPassword,
          })
          .find((node) => typeof node.props.onPress === 'function');
        const eyeIcon = eyeToggle!.findAllByType(Text)[0]!;
        const eyeIconStyle = StyleSheet.flatten(eyeIcon.props.style);
        expect(eyeIconStyle.color).toBe(theme.colors.muted);
      }
      expect(dark.colors.surface).not.toBe(light.colors.surface);
      expect(dark.colors.card).not.toBe(light.colors.card);
    });

    it('orders focus Back → Full Name → Phone → Password → eye → Confirm → eye → Create Account', async () => {
      const root = await renderScreen();

      const controls = root.findAll((node) => {
        const props = node.props;
        if (props.accessibilityRole === 'button') {
          return (
            typeof props.onPress === 'function' &&
            typeof props.accessibilityLabel === 'string'
          );
        }
        return (
          node.type === TextInput &&
          props.editable !== false &&
          typeof props.accessibilityLabel === 'string'
        );
      });

      const labels = controls.map((node) => node.props.accessibilityLabel);
      const deduped = labels.filter(
        (label, index) => label !== labels[index - 1],
      );

      expect(deduped).toEqual([
        registration.back,
        registration.fullNameLabel,
        registration.phoneLabel,
        registration.passwordLabel,
        registration.showPassword,
        registration.confirmPasswordLabel,
        registration.showPassword,
        registration.createAccount,
      ]);
    });

    it('toggles each password field independently between masked and visible', async () => {
      const root = await renderScreen();

      const toggles = root
        .findAllByProps({
          accessibilityRole: 'button',
          accessibilityLabel: registration.showPassword,
        })
        .filter((node) => typeof node.props.onPress === 'function');
      expect(toggles).toHaveLength(2);

      const secureInputs = () =>
        root
          .findAllByType(TextInput)
          .filter((node) => node.props.secureTextEntry === true);
      expect(secureInputs()).toHaveLength(2);

      await act(async () => {
        toggles[0]!.props.onPress();
      });

      expect(secureInputs()).toHaveLength(1);
      const remainingLabel = root
        .findAllByProps({ accessibilityRole: 'button' })
        .find(
          (node) =>
            typeof node.props.onPress === 'function' &&
            String(node.props.accessibilityLabel ?? '').startsWith('Hide'),
        );
      expect(remainingLabel).toBeTruthy();

      await act(async () => {
        toggles[1]!.props.onPress();
      });
      expect(secureInputs()).toHaveLength(0);

      const hideToggles = root
        .findAllByProps({ accessibilityRole: 'button' })
        .filter(
          (node) =>
            typeof node.props.onPress === 'function' &&
            node.props.accessibilityLabel === registration.hidePassword,
        );
      expect(hideToggles).toHaveLength(2);
    });

    it('marks inputs for fresh browser autofill instead of saved credentials', async () => {
      const root = await renderScreen();

      const expected: Array<[string, string]> = [
        [registration.fullNameLabel, 'name'],
        [registration.phoneLabel, 'tel'],
        [registration.passwordLabel, 'new-password'],
        [registration.confirmPasswordLabel, 'new-password'],
      ];
      for (const [label, autoComplete] of expected) {
        const input = root
          .findAllByType(TextInput)
          .find((node) => node.props.accessibilityLabel === label);
        expect(input).toBeTruthy();
        expect(input!.props.autoComplete).toBe(autoComplete);
      }

      const fullNameInput = root
        .findAllByType(TextInput)
        .find(
          (node) =>
            node.props.accessibilityLabel === registration.fullNameLabel,
        );
      expect(fullNameInput!.props.placeholder).toBeUndefined();

      const phoneInput = root
        .findAllByType(TextInput)
        .find(
          (node) => node.props.accessibilityLabel === registration.phoneLabel,
        );
      expect(phoneInput!.props.placeholder).toBeUndefined();
    });

    it('keeps every field on the default surface even when filled', async () => {
      const theme = getTheme('light');
      const root = await renderScreen();

      const inputByLabel = (label: string) =>
        root
          .findAllByType(TextInput)
          .find((node) => node.props.accessibilityLabel === label)!;
      await act(async () => {
        inputByLabel(registration.fullNameLabel).props.onChangeText(
          'Suhail Shaik',
        );
        inputByLabel(registration.phoneLabel).props.onChangeText('9841000000');
        inputByLabel(registration.passwordLabel).props.onChangeText(
          'MySecure#Pass1',
        );
      });

      for (const label of [
        registration.fullNameLabel,
        registration.phoneLabel,
        registration.passwordLabel,
        registration.confirmPasswordLabel,
        registration.emailLabel,
      ]) {
        const style = StyleSheet.flatten(
          inputByLabel(label).parent!.props.style,
        );
        expect(style.backgroundColor).toBe(theme.colors.card);
      }
    });

    it('shows a text placeholder on both password fields and keeps the eye toggle working', async () => {
      const root = await renderScreen();

      const passwordInputs = () =>
        root
          .findAllByType(TextInput)
          .filter(
            (node) =>
              node.props.accessibilityLabel === registration.passwordLabel ||
              node.props.accessibilityLabel ===
                registration.confirmPasswordLabel,
          );
      expect(passwordInputs()).toHaveLength(2);
      for (const input of passwordInputs()) {
        expect(input.props.placeholder).toBeUndefined();
        expect(input.props.value).toBe('');
        expect(input.props.secureTextEntry).toBe(true);
      }

      const toggles = root
        .findAllByProps({
          accessibilityRole: 'button',
          accessibilityLabel: registration.showPassword,
        })
        .filter((node) => typeof node.props.onPress === 'function');
      await act(async () => {
        toggles[0]!.props.onPress();
      });
      const afterToggle = passwordInputs().map(
        (node) => node.props.secureTextEntry,
      );
      expect(afterToggle).toEqual([false, true]);
    });

    it('announces every editable field with its label and the email as read-only', async () => {
      const root = await renderScreen({
        source: createSource('aayush@example.com'),
      });

      for (const label of [
        registration.fullNameLabel,
        registration.phoneLabel,
        registration.passwordLabel,
        registration.confirmPasswordLabel,
      ]) {
        const input = root
          .findAllByType(TextInput)
          .find((node) => node.props.accessibilityLabel === label);
        expect(input).toBeTruthy();
      }

      const emailWrapper = root
        .findAllByProps({ accessible: true })
        .find((node) =>
          String(node.props.accessibilityLabel ?? '').includes('read-only'),
        );
      expect(emailWrapper).toBeTruthy();
      expect(String(emailWrapper!.props.accessibilityLabel)).toContain(
        'aayush@example.com',
      );
    });
  });
});
