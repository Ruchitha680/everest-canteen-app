import { act } from 'react';
import renderer from 'react-test-renderer';

import { SessionInvalidatedNotice } from './SessionInvalidatedNotice';
import { ThemeProvider } from '../../../../theme/ThemeProvider';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 1280, height: 800 })),
}));

async function renderNotice() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme="light">
        <SessionInvalidatedNotice />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('SessionInvalidatedNotice', () => {
  it('renders the invalidated notice', async () => {
    const tree = await renderNotice();

    const overlay = tree.root.findByProps({
      testID: 'session-invalidated-notice',
    });
    expect(overlay).toBeTruthy();
  });

  it('shows the conflict title', async () => {
    const tree = await renderNotice();

    const texts = tree.root.findAllByType(
      require('react-native').Text,
    );
    const title = texts.find((t) => t.props.children === 'Already logged in');
    expect(title).toBeTruthy();
  });
});
