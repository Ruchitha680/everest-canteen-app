import { act } from 'react';
import renderer from 'react-test-renderer';

import CheckoutRoute from '../../../../../app/checkout';

const mockSearchParams: { role?: string } = {};
const mockRedirectHrefs: string[] = [];
let mockSessionRole: 'user' | 'chef' | null = null;
let mockIsAuthenticated = true;
let mockIsLoading = false;
let mockServiceStatus: 'open' | 'paused' = 'open';
let mockIsMenuReady = true;

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => {
    mockRedirectHrefs.push(href);
    return null;
  },
  useLocalSearchParams: () => mockSearchParams,
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
  },
}));

jest.mock('../../../auth/context/SessionContext', () => ({
  useSession: () => ({
    user: { uid: 'user-1', email: 'a@b.c' },
    uid: 'user-1',
    role: mockSessionRole,
    isLoading: mockIsLoading,
    isAuthenticated: mockIsAuthenticated,
    setRole: jest.fn(),
    getIdToken: jest.fn(),
  }),
}));

jest.mock('./CheckoutScreen', () => ({
  CheckoutScreen: () => {
    const { Text } = jest.requireActual('react-native');
    return <Text testID="checkout-screen">checkout</Text>;
  },
}));

jest.mock('../../../menu/context/MenuDataContext', () => ({
  useMenuData: () => ({
    status: mockServiceStatus,
    isMenuReady: mockIsMenuReady,
  }),
}));

jest.mock('../../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({ currentUser: null }),
  getFirebaseFirestore: () => ({}),
}));

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(() => jest.fn()),
  signOut: jest.fn(),
}));

async function renderRoute(): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<CheckoutRoute />);
  });
  return tree;
}

function lastRedirect(): string | undefined {
  return mockRedirectHrefs[mockRedirectHrefs.length - 1];
}

beforeEach(() => {
  mockSearchParams.role = 'user';
  mockSessionRole = 'user';
  mockIsAuthenticated = true;
  mockIsLoading = false;
  mockServiceStatus = 'open';
  mockIsMenuReady = true;
  mockRedirectHrefs.length = 0;
});

describe('CheckoutScreen route guard', () => {
  it('renders the checkout screen when the role param matches the session', async () => {
    const tree = await renderRoute();

    expect(tree.root.findByProps({ testID: 'checkout-screen' })).toBeDefined();
    expect(mockRedirectHrefs).toEqual([]);
  });

  it('redirects to the member menu when the role param is missing', async () => {
    delete mockSearchParams.role;

    await renderRoute();

    expect(lastRedirect()).toBe('/menu?role=user');
  });

  it('redirects to the member menu when the role param is a chef but the session is a user', async () => {
    mockSearchParams.role = 'chef';

    await renderRoute();

    expect(lastRedirect()).toBe('/menu?role=user');
  });

  it('redirects a chef session to the chef menu', async () => {
    mockSearchParams.role = 'chef';
    mockSessionRole = 'chef';

    await renderRoute();

    expect(lastRedirect()).toBe('/menu?role=chef');
  });

  it('redirects to sign-in when there is no session', async () => {
    mockIsAuthenticated = false;
    mockSessionRole = null;

    await renderRoute();

    expect(lastRedirect()).toBe('/sign-in');
  });

  it('never renders checkout for a chef even when the role param matches', async () => {
    mockSearchParams.role = 'chef';
    mockSessionRole = 'chef';

    const tree = await renderRoute();

    expect(() =>
      tree.root.findByProps({ testID: 'checkout-screen' }),
    ).toThrow();
  });

  it('redirects when checkout is entered while the menu is paused', async () => {
    mockServiceStatus = 'paused';

    const tree = await renderRoute();

    expect(lastRedirect()).toBe('/menu?role=user');
    expect(() =>
      tree.root.findByProps({ testID: 'checkout-screen' }),
    ).toThrow();
  });

  it('keeps an already-open checkout mounted when the menu pauses live', async () => {
    const tree = await renderRoute();
    expect(tree.root.findByProps({ testID: 'checkout-screen' })).toBeDefined();

    mockServiceStatus = 'paused';
    await act(async () => {
      tree.update(<CheckoutRoute />);
    });

    expect(mockRedirectHrefs).toEqual([]);
    expect(tree.root.findByProps({ testID: 'checkout-screen' })).toBeDefined();
  });
});
