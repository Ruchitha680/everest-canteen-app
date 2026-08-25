import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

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

import { AuthGuard } from './AuthGuard';

async function renderGuard(): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <AuthGuard>
        <Text testID="protected">protected-content</Text>
      </AuthGuard>,
    );
  });
  return tree;
}

function session(
  overrides: {
    isLoading?: boolean;
    isAuthenticated?: boolean;
  } = {},
) {
  return {
    isLoading: overrides.isLoading ?? false,
    isAuthenticated: overrides.isAuthenticated ?? false,
  };
}

describe('AuthGuard', () => {
  beforeEach(() => {
    mockRedirectHrefs.length = 0;
    mockUseSession.mockReset();
    mockUseSession.mockReturnValue(session());
  });

  it('renders nothing while the initial determination is loading', async () => {
    mockUseSession.mockReturnValue(session({ isLoading: true }));

    const tree = await renderGuard();

    expect(tree.root.findAllByType(Text)).toHaveLength(0);
    expect(mockRedirectHrefs).toEqual([]);
  });

  it('redirects unauthenticated access to sign-in without rendering children', async () => {
    const tree = await renderGuard();

    expect(mockRedirectHrefs).toEqual(['/sign-in']);
    expect(tree.root.findAllByProps({ testID: 'protected' })).toHaveLength(0);
  });

  it('renders children once authenticated', async () => {
    mockUseSession.mockReturnValue(session({ isAuthenticated: true }));

    const tree = await renderGuard();

    expect(tree.root.findByProps({ testID: 'protected' })).toBeDefined();
    expect(mockRedirectHrefs).toEqual([]);
  });

  it('reacts to a mid-use revocation by redirecting on re-render', async () => {
    mockUseSession.mockReturnValue(session({ isAuthenticated: true }));
    const tree = await renderGuard();
    expect(tree.root.findByProps({ testID: 'protected' })).toBeDefined();

    // Session revoked: context flips reactively; guard re-renders.
    mockUseSession.mockReturnValue(session({ isAuthenticated: false }));
    await act(async () => {
      tree.update(
        <AuthGuard>
          <Text testID="protected">protected-content</Text>
        </AuthGuard>,
      );
    });

    expect(mockRedirectHrefs).toEqual(['/sign-in']);
    expect(tree.root.findAllByProps({ testID: 'protected' })).toHaveLength(0);
  });

  it('is idempotent in a stable unauthenticated state', async () => {
    const tree = await renderGuard();
    await act(async () => {
      tree.update(
        <AuthGuard>
          <Text testID="protected">protected-content</Text>
        </AuthGuard>,
      );
    });
    await act(async () => {
      tree.update(
        <AuthGuard>
          <Text testID="protected">protected-content</Text>
        </AuthGuard>,
      );
    });

    expect(new Set(mockRedirectHrefs)).toEqual(new Set(['/sign-in']));
    expect(tree.root.findAllByProps({ testID: 'protected' })).toHaveLength(0);
  });
});
