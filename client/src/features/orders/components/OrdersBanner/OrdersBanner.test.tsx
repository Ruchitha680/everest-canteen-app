import { act, type ReactElement } from 'react';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { OrdersBanner } from './OrdersBanner';

function renderBanner(element: ReactElement): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<ThemeProvider>{element}</ThemeProvider>);
  });
  return tree;
}

describe('OrdersBanner', () => {
  it('renders the message with the provided testID', () => {
    const tree = renderBanner(
      <OrdersBanner
        message="Service is paused"
        messageTestID="orders-notice"
      />,
    );

    expect(
      tree.root.findByProps({ testID: 'orders-notice' }).props.children,
    ).toBe('Service is paused');
  });

  it('announces the banner as an alert', () => {
    const tree = renderBanner(<OrdersBanner message="Heads up" />);

    expect(tree.root.findByProps({ accessibilityRole: 'alert' })).toBeDefined();
  });

  it('uses a warning icon for the warning tone', () => {
    const tree = renderBanner(<OrdersBanner message="Paused" tone="warning" />);

    expect(tree.root.findByProps({ name: 'warning' })).toBeDefined();
  });

  it('uses an error icon for the error tone', () => {
    const tree = renderBanner(<OrdersBanner message="Failed" tone="error" />);

    expect(tree.root.findByProps({ name: 'error-outline' })).toBeDefined();
  });

  it('defaults to the info tone', () => {
    const tree = renderBanner(<OrdersBanner message="Note" />);

    expect(tree.root.findByProps({ name: 'info-outline' })).toBeDefined();
  });
});
