import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import { SessionConflictPrompt } from './SessionConflictPrompt';
import type { SessionConflictInfo } from '../../types';
import { ThemeProvider } from '../../../../theme/ThemeProvider';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 1280, height: 800 })),
}));

const mockConflictInfo: SessionConflictInfo = {
  sessionId: 'session-123',
  createdAt: '2026-08-26T10:00:00.000Z',
  lastActiveAt: '2026-08-26T10:05:00.000Z',
};

async function renderPrompt(
  props: Partial<Parameters<typeof SessionConflictPrompt>[0]> = {},
) {
  const defaultProps = {
    conflictInfo: mockConflictInfo,
    onContinueHere: jest.fn(),
    onGoBack: jest.fn(),
    isInvalidating: false,
    error: null as string | null,
    ...props,
  };

  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme="light">
        <SessionConflictPrompt {...defaultProps} />
      </ThemeProvider>,
    );
  });

  return { tree, props: defaultProps };
}

function findByTestId(tree: renderer.ReactTestRenderer, testId: string) {
  return tree.root.findByProps({ testID: testId });
}

function findAllByTestId(tree: renderer.ReactTestRenderer, testId: string) {
  return tree.root.findAllByProps({ testID: testId });
}

describe('SessionConflictPrompt', () => {
  it('renders conflict prompt with title and message', async () => {
    const { tree } = await renderPrompt();

    expect(findByTestId(tree, 'session-conflict-prompt')).toBeTruthy();
  });

  it('renders continue here and go back buttons', async () => {
    const { tree } = await renderPrompt();

    expect(findByTestId(tree, 'session-conflict-continue')).toBeTruthy();
    expect(findByTestId(tree, 'session-conflict-go-back')).toBeTruthy();
  });

  it('calls onContinueHere when continue button is pressed', async () => {
    const { tree, props } = await renderPrompt();

    const continueButton = findByTestId(tree, 'session-conflict-continue');

    await act(async () => {
      continueButton.props.onPress();
    });

    expect(props.onContinueHere).toHaveBeenCalledTimes(1);
  });

  it('calls onGoBack when go back button is pressed', async () => {
    const { tree, props } = await renderPrompt();

    const goBackButton = findByTestId(tree, 'session-conflict-go-back');

    await act(async () => {
      goBackButton.props.onPress();
    });

    expect(props.onGoBack).toHaveBeenCalledTimes(1);
  });

  it('shows loading state when invalidating', async () => {
    const { tree } = await renderPrompt({ isInvalidating: true });

    const loadingText = tree.root
      .findAllByType(Text)
      .find((node) => node.props.children === 'Signing out other device…');
    expect(loadingText).toBeTruthy();

    const continueButtons = findAllByTestId(tree, 'session-conflict-continue');
    expect(continueButtons).toHaveLength(0);
  });

  it('shows error message when provided', async () => {
    const { tree } = await renderPrompt({
      error: 'Could not sign out the other device',
    });

    expect(findByTestId(tree, 'session-conflict-error')).toBeTruthy();
  });

  it('does not show error when error is null', async () => {
    const { tree } = await renderPrompt({ error: null });

    const errorElements = findAllByTestId(tree, 'session-conflict-error');
    expect(errorElements).toHaveLength(0);
  });
});
