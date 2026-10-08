import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import { useOrderRemovalToast } from './useOrderRemovalToast';
import type { MenuItem } from '../../menu/types';

const mockQuantities: { value: Record<string, number> } = { value: {} };
const mockRemove = jest.fn();
const mockIsActive = jest.fn().mockReturnValue(false);
const mockShow = jest.fn();
const mockDismiss = jest.fn();
let mockItems: MenuItem[] = [];

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
}));

jest.mock('../../cart/context/CartContext', () => ({
  useCart: () => ({
    quantities: mockQuantities.value,
    remove: mockRemove,
  }),
}));

jest.mock('../../toast/context/ToastContext', () => ({
  useToast: () => ({
    show: mockShow,
    dismiss: mockDismiss,
    isActive: mockIsActive,
  }),
}));

import strings from '../../../constants/strings.json';

const MAGGIE: MenuItem = {
  id: 'item-1',
  name: 'Maggie',
  price: 40,
  imageUrl: null,
  isAvailable: true,
  minQuantity: null,
  categoryId: 'cat-1',
  description: '',
};

const PANEER: MenuItem = { ...MAGGIE, id: 'item-2', name: 'Paneer' };

function renderProbe(active: boolean) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<Probe active={active} />);
  });
  return tree;
}

function setActive(tree: renderer.ReactTestRenderer, active: boolean): void {
  act(() => {
    tree.update(<Probe active={active} />);
  });
}

function Probe({ active }: { active: boolean }) {
  useOrderRemovalToast({ items: mockItems, active });
  return <Text>probe</Text>;
}

beforeEach(() => {
  mockQuantities.value = {};
  mockItems = [];
  mockRemove.mockReset();
  mockShow.mockReset();
  mockDismiss.mockReset();
  mockIsActive.mockReset().mockReturnValue(false);
});

describe('useOrderRemovalToast active flag', () => {
  it('stays inert while active is false', () => {
    mockItems = [{ ...MAGGIE, isAvailable: false }];
    mockQuantities.value = { 'item-1': 1 };

    renderProbe(false);

    expect(mockRemove).not.toHaveBeenCalled();
    expect(mockShow).not.toHaveBeenCalled();
  });

  it('removes and announces once active turns true', () => {
    mockItems = [MAGGIE];
    mockQuantities.value = { 'item-1': 1 };

    const tree = renderProbe(false);
    expect(mockShow).not.toHaveBeenCalled();

    mockItems = [{ ...MAGGIE, isAvailable: false }];
    setActive(tree, true);

    expect(mockRemove).toHaveBeenCalledWith('item-1');
    expect(mockShow).toHaveBeenCalledWith(
      strings.orders.itemHidden.replace('{name}', 'Maggie'),
      expect.objectContaining({ mergeKey: 'item-removal' }),
    );
  });

  it('dismisses an already-shown toast when active turns false', () => {
    mockItems = [{ ...MAGGIE, isAvailable: false }];
    mockQuantities.value = { 'item-1': 1 };

    const tree = renderProbe(true);
    expect(mockShow).toHaveBeenCalled();

    setActive(tree, false);

    expect(mockDismiss).toHaveBeenCalledWith('item-removal');
  });

  it('resets the merge episode so a later removal does not carry stale names', () => {
    mockItems = [MAGGIE, PANEER];
    mockQuantities.value = { 'item-1': 1, 'item-2': 1 };

    const tree = renderProbe(true);
    expect(mockShow).not.toHaveBeenCalled();

    // First episode: item-1 becomes hidden while item-2 stays available.
    mockItems = [{ ...MAGGIE, isAvailable: false }, PANEER];
    setActive(tree, true);

    expect(mockShow).toHaveBeenCalledWith(
      strings.orders.itemHidden.replace('{name}', 'Maggie'),
      expect.objectContaining({ mergeKey: 'item-removal' }),
    );

    // Going inactive closes the episode.
    setActive(tree, false);
    mockShow.mockReset();
    mockIsActive.mockReturnValue(false);

    // A later, separate removal must not merge with the closed episode.
    mockItems = [{ ...PANEER, isAvailable: false }];
    mockQuantities.value = { 'item-2': 1 };
    setActive(tree, true);

    expect(mockShow).toHaveBeenCalledWith(
      strings.orders.itemHidden.replace('{name}', 'Paneer'),
      expect.objectContaining({ mergeKey: 'item-removal' }),
    );
  });
});
