jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(() => jest.fn()),
  signOut: jest.fn(),
}));

import { act } from 'react';
import renderer from 'react-test-renderer';

import { useHasUnavailableInCart } from './useHasUnavailableInCart';
import {
  SessionProvider,
  useSession,
} from '../../auth/context/SessionContext';
import { CartProvider } from '../context/CartContext';
import { MenuDataProvider } from '../../menu/context/MenuDataContext';

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({
    currentUser: { uid: 'user-1', getIdToken: async () => 'tok-1' },
  }),
  getFirebaseFirestore: () => ({}),
}));

jest.mock('../../../services/authService', () => ({
  loadPersistedSession: jest.fn().mockResolvedValue(null),
}));

let state = false;

function Probe() {
  state = useHasUnavailableInCart();
  return null;
}

async function mountProbe() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SessionProvider>
        <CartProvider>
          <MenuDataProvider>
            <Probe />
          </MenuDataProvider>
        </CartProvider>
      </SessionProvider>,
    );
    await Promise.resolve();
    await Promise.resolve();
  });
  return tree;
}

describe('useHasUnavailableInCart', () => {
  it('returns false when cart is empty', async () => {
    await mountProbe();
    expect(state).toBe(false);
  });
});
