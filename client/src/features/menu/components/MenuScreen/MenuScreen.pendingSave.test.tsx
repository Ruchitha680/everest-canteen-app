jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
}));

import { act } from 'react';
import { FlatList } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import renderer from 'react-test-renderer';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { CartProvider } from '../../../cart/context/CartContext';
import { ToastProvider } from '../../../toast/context/ToastContext';
import { MenuDataProvider } from '../../context/MenuDataContext';
import { TicketsDataProvider } from '../../../tickets/context/TicketsDataContext';
import { MENU_ITEMS } from '../../data/menuData';
import * as menuStorage from '../../services/menuStorage';
import { MenuScreen } from './MenuScreen';

jest.setTimeout(20000);

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
  }),
  useNavigation: () => ({ addListener: jest.fn(() => jest.fn()) }),
  usePathname: () => '/menu',
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
  },
}));

jest.mock('../../../cart/services/cartApi', () => ({
  addItemToCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
  getCart: jest.fn().mockResolvedValue(null),
  removeCartItemLocally: jest
    .fn()
    .mockResolvedValue({ ok: true, synced: false }),
  setCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
}));

jest.mock('../../../auth/context/SessionContext', () => ({
  useSession: () => ({
    user: null,
    uid: null,
    role: null,
    isLoading: false,
    isAuthenticated: false,
    sessionEndedReason: null,
    setRole: jest.fn(),
    getIdToken: jest.fn(),
    clearSession: jest.fn(),
    dismissSessionEndedNotice: jest.fn(),
    retryRestore: jest.fn(),
  }),
}));

jest.mock('../../../cart/services/cartStorage', () => ({
  subscribeToCartStorage: jest.fn(() => jest.fn()),
  loadCartQuantities: jest.fn().mockResolvedValue({}),
  saveCartQuantities: jest.fn().mockResolvedValue(undefined),
  clearCartQuantities: jest.fn().mockResolvedValue(undefined),
  loadCookingRequest: jest.fn().mockResolvedValue(''),
  saveCookingRequest: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../services/menuRealtime', () => ({
  realtimeMenuSupported: () => false,
  subscribeRemoteMenu: jest.fn(() => jest.fn()),
  realtimeMenuItemsSSESupported: () => false,
  subscribeRemoteMenuItemsSSE: jest.fn(() => jest.fn()),
  realtimeMenuCategoriesSSESupported: () => false,
  subscribeRemoteMenuCategoriesSSE: jest.fn(() => jest.fn()),
  subscribeRemoteCanteenStatus: jest.fn(() => jest.fn()),
}));

jest.mock('../../services/menuStorage', () => {
  const actual = jest.requireActual('../../services/menuStorage');
  return {
    ...actual,
    syncCreatedItem: jest.fn(),
    syncUpdatedItem: jest.fn(),
    syncItemPhotoUpload: jest.fn(),
  };
});

const mockSyncCreatedItem = menuStorage.syncCreatedItem as unknown as jest.Mock;
const mockSyncUpdatedItem = menuStorage.syncUpdatedItem as unknown as jest.Mock;
const mockSyncItemPhotoUpload =
  menuStorage.syncItemPhotoUpload as unknown as jest.Mock;

const PICKED_IMAGE_URI = 'file:///fake-photo.jpg';
const UPLOADED_IMAGE_URL =
  'https://cdn.example.com/menu-items%2Fcustom-9.jpg?alt=media&v=1';

const ORIGINAL_SYNC = process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
let originalFetch: typeof global.fetch;

async function renderChef() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider>
          <ToastProvider>
            <CartProvider>
              <MenuDataProvider>
                <TicketsDataProvider>
                  <MenuScreen role="chef" isCompact={false} />
                </TicketsDataProvider>
              </MenuDataProvider>
            </CartProvider>
          </ToastProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

function findOne(tree: renderer.ReactTestRenderer, testID: string) {
  const all = tree.root.findAll((node) => node.props.testID === testID);
  if (all.length === 0) {
    throw new Error(`No node with testID ${testID}`);
  }
  return all[0]!;
}

function exists(tree: renderer.ReactTestRenderer, testID: string): boolean {
  return tree.root.findAll((node) => node.props.testID === testID).length > 0;
}

function distinctCardIds(tree: renderer.ReactTestRenderer): string[] {
  const ids = tree.root
    .findAll(
      (node) =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('menu-item-'),
    )
    .map((node) => node.props.testID as string);
  return [...new Set(ids)];
}

function imageUriInCard(tree: renderer.ReactTestRenderer, id: string) {
  const card = tree.root.findAll(
    (node) => node.props.testID === `menu-item-${id}`,
  )[0];
  const image = card?.findAll((node) => node.props.testID === 'food-image')[0];
  return image?.props.source?.uri as string | undefined;
}

function nameOccurrencesOutsideModal(
  tree: renderer.ReactTestRenderer,
  name: string,
): number {
  const modal = tree.root.findAll(
    (node) => node.props.testID === 'item-form-modal',
  )[0];
  const matches = tree.root.findAllByProps({ children: name });
  if (!modal) return matches.length;
  return matches.filter((node) => {
    let current: renderer.ReactTestInstance | null = node;
    while (current) {
      if (current === modal) return false;
      current = current.parent;
    }
    return true;
  }).length;
}

function listIds(tree: renderer.ReactTestRenderer): string[] {
  const data = tree.root.findByType(FlatList).props.data as Array<{
    id: string;
  }>;
  return data.map((entry) => entry.id);
}

async function fillNewItem(
  tree: renderer.ReactTestRenderer,
  name: string,
  price: string,
) {
  await act(async () => {
    findOne(tree, 'form-item-name').props.onChangeText(name);
  });
  await act(async () => {
    findOne(tree, 'form-item-description').props.onChangeText(
      `${name} description`,
    );
  });
  await act(async () => {
    findOne(tree, 'form-item-price').props.onChangeText(price);
  });
}

async function pickPhoto(tree: renderer.ReactTestRenderer) {
  await act(async () => {
    if (exists(tree, 'form-item-photo-pick')) {
      findOne(tree, 'form-item-photo-pick').props.onPress();
    } else if (exists(tree, 'form-item-photo-change')) {
      findOne(tree, 'form-item-photo-change').props.onPress();
    } else {
      throw new Error('No photo picker found');
    }
  });
  expect(exists(tree, 'form-item-photo-preview')).toBe(true);
}

function deferUpload(): (value: {
  imageUrl: string | null;
  error: string | null;
}) => void {
  let resolveUpload!: (value: {
    imageUrl: string | null;
    error: string | null;
  }) => void;
  mockSyncItemPhotoUpload.mockReturnValue(
    new Promise((resolve) => {
      resolveUpload = resolve;
    }),
  );
  return resolveUpload;
}

async function flushClose(
  resolveUpload: (value: {
    imageUrl: string | null;
    error: string | null;
  }) => void,
  result: { imageUrl: string | null; error: string | null },
) {
  await act(async () => {
    resolveUpload(result);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('MenuScreen pending photo save', () => {
  beforeEach(async () => {
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
    originalFetch = global.fetch;
    global.fetch = jest.fn(async () => ({
      ok: false,
      status: 503,
      json: async () => ({}),
      text: async () => '',
    })) as unknown as typeof global.fetch;
    mockSyncCreatedItem.mockReset().mockResolvedValue(true);
    mockSyncUpdatedItem.mockReset().mockResolvedValue(undefined);
    mockSyncItemPhotoUpload.mockReset();
    (
      ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock
    ).mockResolvedValue({ granted: true, status: 'granted' });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: PICKED_IMAGE_URI, width: 1200, height: 800 }],
    });
    await AsyncStorage.clear();
  });

  afterAll(() => {
    if (ORIGINAL_SYNC === undefined) {
      delete process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
    } else {
      process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = ORIGINAL_SYNC;
    }
    global.fetch = originalFetch;
  });

  it('keeps the list untouched while a new item photo is still uploading', async () => {
    const tree = await renderChef();

    await act(async () => {
      findOne(tree, 'category-pill-lunch').props.onPress('lunch');
    });
    const before = distinctCardIds(tree);
    expect(before.length).toBeGreaterThan(0);

    const list = tree.root.findByType(FlatList);
    (
      list.instance as unknown as { scrollToIndex: (params: unknown) => void }
    ).scrollToIndex = jest.fn();

    await act(async () => {
      findOne(tree, 'section-add-item').props.onPress();
    });
    await fillNewItem(tree, 'Mango Shake', '70');
    await pickPhoto(tree);

    const resolveUpload = deferUpload();

    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(exists(tree, 'item-form-modal')).toBe(true);
    expect(distinctCardIds(tree)).toEqual(before);
    expect(listIds(tree).some((id) => id.startsWith('custom-'))).toBe(false);
    expect(nameOccurrencesOutsideModal(tree, 'Mango Shake')).toBe(0);

    await flushClose(resolveUpload, {
      imageUrl: UPLOADED_IMAGE_URL,
      error: null,
    });

    expect(exists(tree, 'item-form-modal')).toBe(false);
    const after = distinctCardIds(tree);
    const added = after.filter((id) => !before.includes(id));
    expect(added).toHaveLength(1);
    expect(added[0]).toMatch(/^menu-item-custom-/);
    expect(listIds(tree).some((id) => id.startsWith('custom-'))).toBe(true);
    expect(nameOccurrencesOutsideModal(tree, 'Mango Shake')).toBeGreaterThan(0);
  });

  it('keeps the edited card untouched while its photo replace is uploading', async () => {
    const item = MENU_ITEMS.find((entry) => entry.id === 'lunch-curd-rice')!;
    const originalImageUrl =
      'https://cdn.example.com/menu-items%2Flunch-curd-rice.jpg?alt=media';
    await menuStorage.saveMenuItems(
      MENU_ITEMS.map((entry) =>
        entry.id === item.id ? { ...entry, imageUrl: originalImageUrl } : entry,
      ),
    );

    const tree = await renderChef();

    await act(async () => {
      findOne(tree, 'category-pill-lunch').props.onPress('lunch');
    });
    expect(imageUriInCard(tree, 'lunch-curd-rice')).toBe(originalImageUrl);

    await act(async () => {
      findOne(tree, 'edit-lunch-curd-rice').props.onPress();
    });
    await act(async () => {
      findOne(tree, 'form-item-name').props.onChangeText('Curd Rice Deluxe');
    });
    await pickPhoto(tree);

    const resolveUpload = deferUpload();

    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(exists(tree, 'item-form-modal')).toBe(true);
    expect(imageUriInCard(tree, 'lunch-curd-rice')).toBe(originalImageUrl);
    expect(
      tree.root.findAllByProps({ children: item.name }).length,
    ).toBeGreaterThan(0);
    expect(nameOccurrencesOutsideModal(tree, 'Curd Rice Deluxe')).toBe(0);

    await flushClose(resolveUpload, {
      imageUrl: UPLOADED_IMAGE_URL,
      error: null,
    });

    expect(exists(tree, 'item-form-modal')).toBe(false);
    expect(imageUriInCard(tree, 'lunch-curd-rice')).toBe(UPLOADED_IMAGE_URL);
    expect(
      nameOccurrencesOutsideModal(tree, 'Curd Rice Deluxe'),
    ).toBeGreaterThan(0);
  });
});
