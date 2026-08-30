import { act } from 'react';
import { Platform, Text } from 'react-native';
import renderer from 'react-test-renderer';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockPathname = '/privacy-policy';
const mockUseSession = jest.fn().mockReturnValue({ role: 'user' });
const mockGetState = jest.fn().mockReturnValue({
  routes: [{ name: 'privacy-policy' }],
});

jest.mock('expo-router', () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: mockPush,
  }),
  useNavigation: () => ({
    getState: mockGetState,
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
    mockUseSession.mockReset();
    mockUseSession.mockReturnValue({ role: 'user' });
    mockGetState.mockReset();
    mockGetState.mockReturnValue({ routes: [{ name: 'privacy-policy' }] });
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
    expect(mockGetState).not.toHaveBeenCalled();
  });

  it('does not seed when the previous route is already profile', () => {
    mockGetState.mockImplementation(() => ({
      routes: [
        { name: 'menu' },
        { name: 'profile' },
        { name: 'privacy-policy' },
      ],
    }));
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

  it('seeds the profile screen below the current page on a cold start', () => {
    mockGetState.mockImplementation(() => ({
      routes: [{ name: 'privacy-policy' }],
    }));
    act(() => {
      renderer.create(<Probe />);
    });
    expect(mockReplace).toHaveBeenCalledWith('/profile?role=user');
    expect(mockPush).toHaveBeenCalledWith('/privacy-policy');
  });

  it('seeds the profile screen when a non-profile screen sits beneath the page', () => {
    mockGetState.mockImplementation(() => ({
      routes: [{ name: 'menu' }, { name: 'privacy-policy' }],
    }));
    act(() => {
      renderer.create(<Probe />);
    });
    expect(mockReplace).toHaveBeenCalledWith('/profile?role=user');
    expect(mockPush).toHaveBeenCalledWith('/privacy-policy');
  });

  it('seeds as a fallback when the navigation state is unavailable', () => {
    mockGetState.mockReturnValue(undefined);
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
