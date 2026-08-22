import { act, Component, type ReactElement, type ReactNode } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import { ThemeProvider, useTheme } from './ThemeProvider';

const LIGHT_SURFACE = '#F7F7F7';
const DARK_SURFACE = '#1C1C1E';

function SchemeProbe() {
  const { colors } = useTheme();
  return <Text>{colors.surface}</Text>;
}

class ErrorCatcher extends Component<
  { children: ReactNode },
  { message: string | null }
> {
  state = { message: null as string | null };

  static getDerivedStateFromError(error: unknown) {
    return { message: error instanceof Error ? error.message : String(error) };
  }

  render() {
    if (this.state.message === null) {
      return this.props.children;
    }
    return <Text testID="caught-error">{this.state.message}</Text>;
  }
}

async function renderProviderTree(element: ReactElement) {
  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(element);
  });
  return tree!;
}

function renderedSurface(tree: renderer.ReactTestRenderer): string {
  return tree.root.findByType(Text).props.children;
}

describe('ThemeProvider', () => {
  it('resolves the light theme by default', async () => {
    const tree = await renderProviderTree(
      <ThemeProvider>
        <SchemeProbe />
      </ThemeProvider>,
    );
    expect(renderedSurface(tree)).toBe(LIGHT_SURFACE);
  });

  it('resolves the dark theme when the scheme override is dark', async () => {
    const tree = await renderProviderTree(
      <ThemeProvider colorScheme="dark">
        <SchemeProbe />
      </ThemeProvider>,
    );
    expect(renderedSurface(tree)).toBe(DARK_SURFACE);
  });

  it('updates consumers live when the scheme changes', async () => {
    let tree: renderer.ReactTestRenderer | undefined;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider colorScheme="dark">
          <SchemeProbe />
        </ThemeProvider>,
      );
    });
    await act(async () => {
      tree!.update(
        <ThemeProvider colorScheme="light">
          <SchemeProbe />
        </ThemeProvider>,
      );
    });
    expect(renderedSurface(tree!)).toBe(LIGHT_SURFACE);
  });

  it('fails fast when useTheme is used without a provider', async () => {
    let tree: renderer.ReactTestRenderer | undefined;
    await act(async () => {
      tree = renderer.create(
        <ErrorCatcher>
          <SchemeProbe />
        </ErrorCatcher>,
      );
    });
    const caught = tree!.root.findByProps({ testID: 'caught-error' });
    expect(caught.props.children).toMatch(
      /useTheme must be used within a ThemeProvider/,
    );
  });
});
