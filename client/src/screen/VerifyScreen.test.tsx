import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import { router } from 'expo-router';
import { useRegistration } from '../hooks/useRegistration';
import type { SubmitState } from '../types';
import { VerifyScreen } from './VerifyScreen';

jest.mock('expo-router', () => ({
  router: {
    back: jest.fn(),
  },
}));

const mockRouterBack = router.back as jest.Mock;

jest.mock('../hooks/useRegistration', () => ({
  useRegistration: jest.fn(),
}));

const mockUseRegistration = jest.mocked(useRegistration);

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

async function renderScreen() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<VerifyScreen />);
  });
  return tree.root;
}

describe('VerifyScreen', () => {
  beforeEach(() => {
    mockUseRegistration.mockReset();
    mockRegistration({});
    mockRouterBack.mockClear();
  });

  it('renders the email input and Send Link button', async () => {
    const root = await renderScreen();

    expect(
      root.findByProps({
        children: 'Email address',
      }),
    ).toBeTruthy();
    expect(root.findByProps({ children: 'Send Link' }));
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

  it('shows the inbox hints and keeps the button enabled after sending', async () => {
    mockRegistration({ submitState: 'sent' });

    const root = await renderScreen();
    const texts = root.findAllByType(Text).map((node) => node.props.children);

    expect(texts).toContain(
      "We'll send a verification link to your email spam, then you can complete your profile.",
    );
    expect(texts).toContain(
      "If you haven't got the link, please recheck the email.",
    );
    expect(texts).not.toContain('Verification email sent');

    const buttons = root
      .findAllByProps({ accessibilityRole: 'button' })
      .filter((node) => typeof node.props.onPress === 'function');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.props.disabled).toBe(false);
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
    expect(button.props.disabled).toBe(false);
  });

  it('surfaces validation messages through the shared input error prop', async () => {
    mockRegistration({ validationErrorKey: 'errorWrongDomain' });

    const root = await renderScreen();

    expect(
      root.findByProps({
        children: 'Only Everest Engineering emails are accepted.',
      }),
    ).toBeTruthy();
  });

  it('returns to the login screen when the back link is pressed', async () => {
    const root = await renderScreen();

    const backLink = root.findByProps({ testID: 'verify-back-to-login' });
    await act(async () => {
      backLink.props.onPress();
    });

    expect(mockRouterBack).toHaveBeenCalledTimes(1);
  });
});
