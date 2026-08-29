import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn().mockReturnValue(true);
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
}));

const mockUseSession = jest.fn().mockReturnValue({ role: 'user' });
jest.mock('../../../auth/context/SessionContext', () => ({
  useSession: () => mockUseSession(),
}));

jest.mock('../../hooks/useProfileBackSeed', () => ({
  useProfileBackSeed: jest.fn(),
}));

import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { LegalPage } from './LegalPage';

async function renderPage(): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider colorScheme="light">
          <LegalPage title="Privacy Policy">
            <Text>content</Text>
          </LegalPage>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

describe('LegalPage', () => {
  beforeEach(() => {
    mockBack.mockReset();
    mockReplace.mockReset();
    mockCanGoBack.mockReset();
    mockCanGoBack.mockReturnValue(true);
    mockUseSession.mockReset();
    mockUseSession.mockReturnValue({ role: 'user' });
  });

  it('goes back when the back stack exists', async () => {
    const tree = await renderPage();

    await act(async () => {
      tree.root.findByProps({ testID: 'legal-back' }).props.onPress();
    });

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('goes to profile instead of GO_BACK when the page was opened directly', async () => {
    mockCanGoBack.mockReturnValue(false);
    const tree = await renderPage();

    await act(async () => {
      tree.root.findByProps({ testID: 'legal-back' }).props.onPress();
    });

    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/profile?role=user');
  });

  it('falls back to sign-in when no stack exists and the role is unresolved', async () => {
    mockCanGoBack.mockReturnValue(false);
    mockUseSession.mockReturnValue({ role: null });
    const tree = await renderPage();

    await act(async () => {
      tree.root.findByProps({ testID: 'legal-back' }).props.onPress();
    });

    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  });
});
