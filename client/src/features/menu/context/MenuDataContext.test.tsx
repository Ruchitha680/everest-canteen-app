import { act } from 'react';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import renderer from 'react-test-renderer';

import { MENU_ITEMS } from '../data/menuData';
import {
  MenuDataProvider,
  STATUS_SAVE_LATENCY_MS,
  useMenuData,
  type MenuDataContextValue,
} from './MenuDataContext';

function Probe({
  onState,
}: {
  onState: (value: MenuDataContextValue) => void;
}) {
  onState(useMenuData());
  return <Text>probe</Text>;
}

async function mountProbe(
  onState: (value: MenuDataContextValue) => void,
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <MenuDataProvider>
        <Probe onState={onState} />
      </MenuDataProvider>,
    );
    // Allow the storage restore effect to settle before the caller mutates.
    await Promise.resolve();
    await Promise.resolve();
  });
  return tree;
}

describe('MenuDataContext persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('falls back to seeded items when storage is empty', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    expect(state.items).toEqual(MENU_ITEMS);
    await act(async () => {
      tree.unmount();
    });
  });

  it('restores edits, additions and availability across a remount', async () => {
    let state!: MenuDataContextValue;
    const first = await mountProbe((value) => {
      state = value;
    });

    act(() => {
      state.toggleItemAvailability('breakfast-aloo-paratha');
    });
    act(() => {
      state.saveItem({
        name: 'Persistence Test Item',
        description: 'Added by the sync test.',
        price: 15,
        minQuantity: 2,
        categoryId: 'snacks',
      });
    });
    act(() => {
      state.deleteItem('breakfast-bread-omelette');
    });
    await act(async () => {
      first.unmount();
    });

    let restored!: MenuDataContextValue;
    const second = await mountProbe((value) => {
      restored = value;
    });

    const toggled = restored.items.find(
      (item) => item.id === 'breakfast-aloo-paratha',
    );
    expect(toggled?.isAvailable).toBe(false);
    expect(
      restored.items.some((item) => item.name === 'Persistence Test Item'),
    ).toBe(true);
    expect(
      restored.items.some((item) => item.id === 'breakfast-bread-omelette'),
    ).toBe(false);

    await act(async () => {
      second.unmount();
    });
  });

  it('persists and restores the Open/Paused state across a remount', async () => {
    let state!: MenuDataContextValue;
    const first = await mountProbe((value) => {
      state = value;
    });
    expect(state.status).toBe('open');

    jest.useFakeTimers();
    act(() => {
      state.toggleStatus();
    });
    await act(async () => {
      jest.advanceTimersByTime(STATUS_SAVE_LATENCY_MS);
    });
    expect(state.status).toBe('paused');
    expect(AsyncStorage.getItem('canteen.status.v1')).resolves.toBe(
      JSON.stringify('paused'),
    );
    await act(async () => {
      first.unmount();
    });
    jest.useRealTimers();

    let restored!: MenuDataContextValue;
    const second = await mountProbe((value) => {
      restored = value;
    });
    expect(restored.status).toBe('paused');

    await act(async () => {
      second.unmount();
    });
  });

  it('toggles Hide/Show correctly on rapid consecutive taps', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    const targetId = 'breakfast-aloo-paratha';
    expect(state.items.find((i) => i.id === targetId)?.isAvailable).toBe(true);

    // Two taps back-to-back with no re-render in between: Hide then Show
    // must land back in the available state (stale-closure regression).
    act(() => {
      state.toggleItemAvailability(targetId);
      state.toggleItemAvailability(targetId);
    });

    const after = state.items.find((i) => i.id === targetId);
    expect(after?.isAvailable).toBe(true);

    await act(async () => {
      tree.unmount();
    });
  });
});

describe('MenuDataContext shared-store pushes (remote sync on)', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(async () => {
    await AsyncStorage.clear();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://api.test';
    process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = 'on';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], added: 0, skipped: 0 }),
    });
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
    jest.restoreAllMocks();
  });

  function callsTo(method: string, urlPart: string): unknown[][] {
    return (global.fetch as jest.Mock).mock.calls.filter(
      ([url, init]) =>
        String(url).includes(urlPart) &&
        (init as RequestInit | undefined)?.method === method,
    );
  }

  it('pushes create, edit, hide/show and delete to the API', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    // Let the mount-time bootstrap calls settle before mutating.
    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      state.saveItem({
        name: 'Shared Special',
        description: 'Created during the sync test.',
        price: 60,
        minQuantity: null,
        categoryId: 'snacks',
      });
    });
    const createdId = state.items.find((item) =>
      item.id.startsWith('custom-'),
    )?.id;
    expect(createdId).toBeDefined();

    act(() => {
      state.toggleItemAvailability('breakfast-aloo-paratha');
    });
    act(() => {
      state.deleteItem('breakfast-bread-omelette');
    });
    act(() => {
      state.saveItem(
        {
          name: 'Shared Special Renamed',
          description: 'Created during the sync test.',
          price: 65,
          minQuantity: null,
          categoryId: 'snacks',
        },
        createdId,
      );
    });

    // Flush the fire-and-forget pushes.
    await act(async () => {
      await Promise.resolve();
    });

    expect(callsTo('POST', '/api/v1/menu/items')).toHaveLength(1);
    expect(
      callsTo('PATCH', '/api/v1/menu/items/breakfast-aloo-paratha'),
    ).toHaveLength(1);
    expect(
      callsTo('DELETE', '/api/v1/menu/items/breakfast-bread-omelette'),
    ).toHaveLength(1);
    expect(callsTo('PATCH', `/api/v1/menu/items/${createdId}`)).toHaveLength(1);

    await act(async () => {
      tree.unmount();
    });
  });

  it('deleting a freshly created item removes it and pushes that id to the API', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      state.saveItem({
        name: 'Deleted Right After Create',
        description: 'Removed immediately.',
        price: 55,
        minQuantity: null,
        categoryId: 'snacks',
      });
    });
    const createdId = state.items.find((item) =>
      item.id.startsWith('custom-'),
    )?.id;
    expect(createdId).toBeDefined();

    // The chef removes it; the item must leave the local list at once.
    act(() => {
      state.deleteItem(createdId as string);
    });
    expect(state.items.find((item) => item.id === createdId)).toBeUndefined();

    await act(async () => {
      await Promise.resolve();
    });

    // ...and the DELETE is aimed at the same id used at creation, so the
    // server removes the right document and users stop seeing the item.
    expect(callsTo('DELETE', `/api/v1/menu/items/${createdId}`)).toHaveLength(
      1,
    );

    await act(async () => {
      tree.unmount();
    });
  });

  it('pushes Open/Paused toggles to the shared store', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    await act(async () => {
      await Promise.resolve();
    });

    jest.useFakeTimers();
    act(() => {
      state.toggleStatus();
    });
    await act(async () => {
      jest.advanceTimersByTime(STATUS_SAVE_LATENCY_MS);
    });
    jest.useRealTimers();

    // Flush the fire-and-forget push.
    await act(async () => {
      await Promise.resolve();
    });

    const puts = callsTo('PUT', '/api/v1/canteen/status');
    expect(puts).toHaveLength(1);
    const init = (puts[0] as unknown[])[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toStrictEqual({ status: 'paused' });

    await act(async () => {
      tree.unmount();
    });
  });

  it('pushes each side of a rapid Hide/Show toggle with the right payload', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    // Let the mount-time bootstrap calls settle before mutating.
    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      state.toggleItemAvailability('breakfast-aloo-paratha');
      state.toggleItemAvailability('breakfast-aloo-paratha');
    });

    // Flush the fire-and-forget pushes.
    await act(async () => {
      await Promise.resolve();
    });

    const patches = callsTo(
      'PATCH',
      '/api/v1/menu/items/breakfast-aloo-paratha',
    );
    expect(patches).toHaveLength(2);
    const bodies = patches.map(([, init]) => {
      const parsed = JSON.parse(String((init as RequestInit).body)) as {
        isAvailable?: boolean;
      };
      return parsed.isAvailable;
    });
    expect(bodies).toEqual([false, true]);

    await act(async () => {
      tree.unmount();
    });
  });

  it('updates categoryId without creating duplicates', async () => {
    let state!: MenuDataContextValue;
    const tree = await mountProbe((value) => {
      state = value;
    });

    const originalCount = state.items.length;
    const item = state.items.find((i) => i.id === 'breakfast-aloo-paratha');
    expect(item).toBeDefined();
    expect(item!.categoryId).toBe('breakfast');

    act(() => {
      state.saveItem(
        {
          name: item!.name,
          description: item!.description,
          price: item!.price,
          minQuantity: item!.minQuantity,
          categoryId: 'snacks',
        },
        'breakfast-aloo-paratha',
      );
    });

    expect(state.items.length).toBe(originalCount);
    const updated = state.items.find((i) => i.id === 'breakfast-aloo-paratha');
    expect(updated?.categoryId).toBe('snacks');
    expect(updated?.name).toBe(item!.name);

    const duplicates = state.items.filter((i) => i.name === item!.name);
    expect(duplicates).toHaveLength(1);

    await act(async () => {
      tree.unmount();
    });
  });
});
