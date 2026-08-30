import { act } from 'react';
import { Platform, Text } from 'react-native';
import renderer from 'react-test-renderer';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockCanGoBack = jest.fn().mockReturnValue(false);
const mockPathname = '/privacy-policy';
const mockUseSession = jest.fn().mockReturnValue({ role: 'user' });

jest.mock('expo-router', () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: mockPush,
    canGoBack: mockCanGoBack,
  }),
  usePathname: () => mockPathname,
}));

jest.mock('../../auth/context/SessionContext', () => ({
  useSession: () => mockUseSession(),
}));

import { useProfileBackSeed } from './useProfileBackSeed';

function Probe() {
  useProfileBackSeed();
  return <Text>probe</Text>;
}

describe('useProfileBackSeed', () => {
  const originalOS = Platform.OS;

  beforeAll(() => {
    Platform.OS = 'android';
  });

  afterEach(() => {
    Platform.OS = 'android';
    mockReplace.mockReset();
    mockPush.mockReset();
    mockCanGoBack.mockReset();
    mockCanGoBack.mockReturnValue(false);
    mockUseSession.mockReset();
    mockUseSession.mockReturnValue({ role: 'user' });
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  it('does nothing on web', () => {
    Platform.OS = 'web';
    act(() => {
      renderer.create(<Probe />);
    });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockCanGoBack).not.toHaveBeenCalled();
  });

  it('does not navigate when the back stack already exists', () => {
    mockCanGoBack.mockReturnValue(true);
    act(() => {
      renderer.create(<Probe />);
    });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('does not navigate while the session role is still resolving', () => {
    mockUseSession.mockReturnValue({ role: null });
    act(() => {
      renderer.create(<Probe />);
    });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('seeds the profile screen below the current page', () => {
    act(() => {
      renderer.create(<Probe />);
    });
    expect(mockReplace).toHaveBeenCalledWith('/profile?role=user');
    expect(mockPush).toHaveBeenCalledWith('/privacy-policy');
  });

  it('only seeds once', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Probe />);
    });
    act(() => {
      tree.update(<Probe />);
    });
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
});
