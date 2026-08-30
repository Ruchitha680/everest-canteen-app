import { act } from 'react';
import renderer from 'react-test-renderer';

import { CartWarningProvider, useCartWarning } from './CartWarningContext';

function Consumer({
  onState,
}: {
  onState: (value: ReturnType<typeof useCartWarning>) => void;
}) {
  onState(useCartWarning());
  return null;
}

async function mountProvider() {
  let state!: ReturnType<typeof useCartWarning>;
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <CartWarningProvider>
        <Consumer
          onState={(v) => {
            state = v;
          }}
        />
      </CartWarningProvider>,
    );
  });
  return {
    tree,
    stateRef: {
      get current() {
        return state;
      },
    },
  };
}

describe('CartWarningContext', () => {
  it('starts with empty pending removals', async () => {
    const { stateRef } = await mountProvider();
    expect(stateRef.current.pendingRemovals).toEqual([]);
  });

  it('records a removal and updates pendingRemovals', async () => {
    const { stateRef } = await mountProvider();

    act(() => {
      stateRef.current.recordRemoval('item-1', 'Maggie');
    });

    expect(stateRef.current.pendingRemovals).toEqual([
      { id: 'item-1', name: 'Maggie' },
    ]);
  });

  it('accumulates multiple removals', async () => {
    const { stateRef } = await mountProvider();

    act(() => {
      stateRef.current.recordRemoval('item-1', 'Maggie');
    });
    act(() => {
      stateRef.current.recordRemoval('item-2', 'Egg Rice');
    });

    expect(stateRef.current.pendingRemovals).toEqual([
      { id: 'item-1', name: 'Maggie' },
      { id: 'item-2', name: 'Egg Rice' },
    ]);
  });

  it('consumeRemovals returns and clears the list', async () => {
    const { stateRef } = await mountProvider();

    act(() => {
      stateRef.current.recordRemoval('item-1', 'Maggie');
      stateRef.current.recordRemoval('item-2', 'Egg Rice');
    });

    let entries: { id: string; name: string }[] = [];
    act(() => {
      entries = stateRef.current.consumeRemovals();
    });

    expect(entries).toEqual([
      { id: 'item-1', name: 'Maggie' },
      { id: 'item-2', name: 'Egg Rice' },
    ]);
    expect(stateRef.current.pendingRemovals).toEqual([]);
  });

  it('consumeRemovals returns empty array when nothing pending', async () => {
    const { stateRef } = await mountProvider();

    let entries: { id: string; name: string }[] = [];
    act(() => {
      entries = stateRef.current.consumeRemovals();
    });

    expect(entries).toEqual([]);
  });
});
