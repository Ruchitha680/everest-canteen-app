import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import { SessionInvalidatedNotice } from './SessionInvalidatedNotice';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import strings from '../../../../constants/strings.json';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 1280, height: 800 })),
}));

async function renderNotice(onDismiss = jest.fn()) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme="light">
        <SessionInvalidatedNotice onDismiss={onDismiss} />
      </ThemeProvider>,
    );
  });
  return { tree, onDismiss };
}

describe('SessionInvalidatedNotice', () => {
  it('renders the invalidated notice', async () => {
    const { tree } = await renderNotice();

    const overlay = tree.root.findByProps({
      testID: 'session-invalidated-notice',
    });
    expect(overlay).toBeTruthy();
  });

  it('shows a dedicated signed-out title', async () => {
    const { tree } = await renderNotice();

    const texts = tree.root.findAllByType(Text);
    const title = texts.find(
      (t) => t.props.children === strings.auth.session.invalidatedTitle,
    );
    expect(title).toBeTruthy();
  });

  it('shows the message explaining why the session ended', async () => {
    const { tree } = await renderNotice();

    const texts = tree.root.findAllByType(Text);
    expect(
      texts.find(
        (t) => t.props.children === strings.auth.session.invalidatedNotice,
      ),
    ).toBeTruthy();
  });

  it('calls onDismiss when the dismiss button is pressed', async () => {
    const { tree, onDismiss } = await renderNotice();

    const button = tree.root.findByProps({
      testID: 'session-invalidated-dismiss',
    });
    await act(async () => {
      button.props.onPress();
    });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
