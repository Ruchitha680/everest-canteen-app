import { act } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import renderer from 'react-test-renderer';
import { PrimaryButton } from '../../../../components/PrimaryButton/PrimaryButton';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { AuthStatusScreenProps } from './AuthStatusScreen';
import { AuthStatusScreen } from './AuthStatusScreen';

const theme = getTheme('light');

async function renderStatus(
  overrides: Partial<AuthStatusScreenProps> = {},
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  const props: AuthStatusScreenProps = {
    processingMessage: 'Working…',
    ...overrides,
  };
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <AuthStatusScreen {...props} />
      </ThemeProvider>,
    );
  });
  return tree;
}

function texts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .map((node) => node.props.children)
    .flat()
    .filter((value): value is string => typeof value === 'string');
}

describe('AuthStatusScreen', () => {
  it('shows a spinner and message while processing', async () => {
    const tree = await renderStatus();

    expect(tree.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(
      0,
    );
    expect(texts(tree)).toContain('Working…');
  });

  it('shows the error message and action button when error is set', async () => {
    const onAction = jest.fn();
    const tree = await renderStatus({
      error: 'Something went wrong',
      actionTitle: 'Try again',
      onAction,
    });

    expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    expect(texts(tree)).toContain('Something went wrong');

    const button = tree.root.findByType(PrimaryButton);
    expect(button.props.title).toBe('Try again');
    expect(button.props.onPress).toBe(onAction);
  });

  it('omits the action button without an action handler', async () => {
    const tree = await renderStatus({ error: 'Failed' });

    expect(tree.root.findAllByType(PrimaryButton)).toHaveLength(0);
  });

  it('renders the spinner in the primary color', async () => {
    const tree = await renderStatus();

    const spinner = tree.root.findByType(ActivityIndicator);
    expect(spinner.props.color).toBe(theme.colors.primary);
  });
});
