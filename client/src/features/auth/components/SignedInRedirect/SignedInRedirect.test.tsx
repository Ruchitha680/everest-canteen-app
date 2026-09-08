import { act } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../../../theme/ThemeProvider';

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => {
    mockRedirectHrefs.push(href);
    return null;
  },
}));

jest.mock('../../context/SessionContext', () => ({
  useSession: () => mockUseSession(),
}));

const mockUseSession = jest.fn();
const mockRedirectHrefs: string[] = [];

import { SignedInRedirect } from './SignedInRedirect';

async function renderGuard(): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme="light">
        <SignedInRedirect>
          <Text testID="guest">guest-content</Text>
        </SignedInRedirect>
      </ThemeProvider>,
    );
  });
  return tree;
}

function session(
  overrides: {
    isLoading?: boolean;
    isAuthenticated?: boolean;
    role?: string | null;
  } = {},
) {
  return {
    isLoading: overrides.isLoading ?? false,
    isAuthenticated: overrides.isAuthenticated ?? false,
    role: overrides.role ?? null,
  };
}

describe('SignedInRedirect', () => {
  beforeEach(() => {
    mockRedirectHrefs.length = 0;
    mockUseSession.mockReset();
    mockUseSession.mockReturnValue(session());
  });

  it('shows a spinner while the session determination is loading', async () => {
    mockUseSession.mockReturnValue(session({ isLoading: true }));

    const tree = await renderGuard();

    expect(tree.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(
      0,
    );
    expect(mockRedirectHrefs).toEqual([]);
  });

  it('redirects an authenticated member to their role home', async () => {
    mockUseSession.mockReturnValue(
      session({ isAuthenticated: true, role: 'user' }),
    );

    const tree = await renderGuard();

    expect(mockRedirectHrefs).toEqual(['/menu?role=user']);
    expect(tree.root.findAllByProps({ testID: 'guest' })).toHaveLength(0);
  });

  it('redirects a chef member to the menu with their role', async () => {
    mockUseSession.mockReturnValue(
      session({ isAuthenticated: true, role: 'chef' }),
    );

    await renderGuard();

    expect(mockRedirectHrefs).toEqual(['/menu?role=chef']);
  });

  it('renders children for a role-less guest', async () => {
    const tree = await renderGuard();

    expect(tree.root.findByProps({ testID: 'guest' })).toBeDefined();
    expect(mockRedirectHrefs).toEqual([]);
  });

  it('renders children for a Firebase user that has no role yet', async () => {
    mockUseSession.mockReturnValue(
      session({ isAuthenticated: false, role: null }),
    );

    const tree = await renderGuard();

    expect(tree.root.findByProps({ testID: 'guest' })).toBeDefined();
    expect(mockRedirectHrefs).toEqual([]);
  });

  it('reacts to authentication by redirecting on re-render', async () => {
    const tree = await renderGuard();
    expect(tree.root.findByProps({ testID: 'guest' })).toBeDefined();

    mockUseSession.mockReturnValue(
      session({ isAuthenticated: true, role: 'user' }),
    );
    await act(async () => {
      tree.update(
        <ThemeProvider colorScheme="light">
          <SignedInRedirect>
            <Text testID="guest">guest-content</Text>
          </SignedInRedirect>
        </ThemeProvider>,
      );
    });

    expect(mockRedirectHrefs).toEqual(['/menu?role=user']);
    expect(tree.root.findAllByProps({ testID: 'guest' })).toHaveLength(0);
  });
});
