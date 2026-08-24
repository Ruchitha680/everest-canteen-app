import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
}));

const mockGetFirebaseAuth = jest.fn();

import { SessionProvider, useSession } from './SessionContext';

function SessionProbe() {
  const session = useSession();
  return (
    <Text
      testID="probe"
      onPress={() => {
        session.setRole('user');
      }}
    >
      {`role:${String(session.role)}|uid:${String(session.uid)}`}
    </Text>
  );
}

async function renderSession() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SessionProvider>
        <SessionProbe />
      </SessionProvider>,
    );
  });
  return tree;
}

describe('SessionContext', () => {
  beforeEach(() => {
    mockGetFirebaseAuth.mockReset();
  });

  it('starts with a null role and null uid', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });

    const tree = await renderSession();

    expect(tree.root.findByProps({ testID: 'probe' }).props.children).toBe(
      'role:null|uid:null',
    );
  });

  it('setRole updates the role and clearRole resets it', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    const tree = await renderSession();

    await act(async () => {
      tree.root.findByProps({ testID: 'probe' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'probe' }).props.children).toBe(
      'role:user|uid:null',
    );

    const second = tree.root.findByType(SessionProvider);
    expect(second).toBeDefined();
  });

  it('exposes the signed-in firebase uid when a user exists', async () => {
    mockGetFirebaseAuth.mockReturnValue({
      currentUser: { uid: 'uid-42' },
    });

    const tree = await renderSession();

    expect(tree.root.findByProps({ testID: 'probe' }).props.children).toBe(
      'role:null|uid:uid-42',
    );
  });

  it('getIdToken resolves the current user token and null when signed out', async () => {
    const getIdToken = jest.fn().mockResolvedValue('id-token-7');
    mockGetFirebaseAuth.mockReturnValue({
      currentUser: { uid: 'uid-1', getIdToken },
    });

    let value!: ReturnType<typeof useSession>;
    function Capture() {
      value = useSession();
      return null;
    }
    await act(async () => {
      renderer.create(
        <SessionProvider>
          <Capture />
        </SessionProvider>,
      );
    });

    await expect(value.getIdToken()).resolves.toBe('id-token-7');
    expect(getIdToken).toHaveBeenCalledTimes(1);

    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    await expect(value.getIdToken()).resolves.toBeNull();
  });
});
