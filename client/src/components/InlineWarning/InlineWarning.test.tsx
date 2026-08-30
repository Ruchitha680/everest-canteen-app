import { act } from 'react';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../theme/ThemeProvider';
import { InlineWarning } from './InlineWarning';

describe('InlineWarning', () => {
  it('renders the message text', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <InlineWarning message="Vada Pav requires minimum 5 units" />
        </ThemeProvider>,
      );
    });
    const text = tree.root.findByProps({
      children: 'Vada Pav requires minimum 5 units',
    });
    expect(text).toBeTruthy();
  });

  it('has accessibility role of alert', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <InlineWarning message="Test warning" />
        </ThemeProvider>,
      );
    });
    const container = tree.root.findByProps({ accessibilityRole: 'alert' });
    expect(container).toBeTruthy();
  });

  it('applies warning icon', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <InlineWarning message="Test" testID="warn" />
        </ThemeProvider>,
      );
    });
    const icon = tree.root.findByProps({ name: 'warning' });
    expect(icon).toBeTruthy();
  });

  it('applies testID when provided', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <InlineWarning message="Test" testID="my-warning" />
        </ThemeProvider>,
      );
    });
    const container = tree.root.findByProps({ testID: 'my-warning' });
    expect(container).toBeTruthy();
  });
});
