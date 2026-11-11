import { act } from 'react';
import { TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import strings from '../../../../constants/strings.json';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { MENU_CATEGORIES } from '../../data/menuData';
import {
  ItemFormModal,
  type ItemDraft,
  type ItemSaveResult,
} from './ItemFormModal';
import { pickMenuImage } from '../../services/menuImageApi';
import { remoteSyncEnabled } from '../../services/menuApi';
import type { MenuItem } from '../../types';

jest.mock('../../services/menuImageApi', () => ({
  pickMenuImage: jest.fn(),
}));

jest.mock('../../services/menuApi', () => ({
  remoteSyncEnabled: jest.fn(),
}));

const mockPickMenuImage = jest.mocked(pickMenuImage);
const mockRemoteSyncEnabled = jest.mocked(remoteSyncEnabled);

const ITEM_WITH_PHOTO: MenuItem = {
  id: 'lunch-1',
  categoryId: 'lunch',
  name: 'Veg Biryani',
  description: 'Aromatic biryani.',
  price: 70,
  imageUrl:
    'https://firebasestorage.googleapis.com/v0/b/canteen-bucket/o/menu-items%2Fcustom-lunch-1.jpg?alt=media',
  isAvailable: true,
  minQuantity: 1,
  maxQuantity: 20,
};

const CATEGORIES = MENU_CATEGORIES;

const PREPARED_PHOTO = {
  uri: 'file:///tmp/resized.jpg',
  fileName: 'menu-photo.jpg',
  mimeType: 'image/jpeg',
};

interface ModalProps {
  visible: boolean;
  categories: typeof CATEGORIES;
  items?: Parameters<typeof ItemFormModal>[0]['items'];
  defaultCategoryId?: string;
  item?: Parameters<typeof ItemFormModal>[0]['item'];
  isEdit?: boolean;
  onSave: Parameters<typeof ItemFormModal>[0]['onSave'];
  onClose: () => void;
}

async function renderModal(overrides: Partial<ModalProps> = {}) {
  let tree!: renderer.ReactTestRenderer;
  const props: ModalProps = {
    visible: true,
    categories: CATEGORIES,
    items: [],
    defaultCategoryId: CATEGORIES[0]!.id,
    onSave: () => {},
    onClose: () => {},
    ...overrides,
  };
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider>
          <ItemFormModal {...props} />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return {
    tree,
    props,
    async setOpen(visible: boolean) {
      await act(async () => {
        tree.update(
          <SafeAreaProvider
            initialMetrics={{
              insets: { top: 0, bottom: 0, left: 0, right: 0 },
              frame: { x: 0, y: 0, width: 0, height: 0 },
            }}
          >
            <ThemeProvider>
              <ItemFormModal {...props} visible={visible} />
            </ThemeProvider>
          </SafeAreaProvider>,
        );
      });
    },
  };
}

function findOne(
  tree: renderer.ReactTestRenderer,
  testID: string,
): renderer.ReactTestInstance {
  return tree.root.findByProps({ testID });
}

async function fillValidItem(tree: renderer.ReactTestRenderer): Promise<void> {
  await act(async () => {
    findOne(tree, 'form-item-name').props.onChangeText('Honey Tea');
    findOne(tree, 'form-item-description').props.onChangeText('Warm honey tea');
    findOne(tree, 'form-item-price').props.onChangeText('45');
  });
}

describe('ItemFormModal', () => {
  it('renders nothing while not visible', async () => {
    const { tree } = await renderModal({ visible: false });

    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
  });

  it('shows the Add item title in the heading font and every field', async () => {
    const { tree } = await renderModal();

    expect(findOne(tree, 'item-form-modal')).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.menu.addItemTitle }).props.style
        .fontFamily,
    ).toBe(getTheme('light').typography.family.displayBold);
    for (const testID of [
      'form-item-name',
      'form-item-description',
      'form-item-price',
      'form-item-qty',
      'form-category',
      'form-cancel',
      'form-save',
    ]) {
      expect(findOne(tree, testID)).toBeDefined();
    }
  });

  it('defaults Quantity to 1 and the category to the active tab', async () => {
    const { tree } = await renderModal({ defaultCategoryId: 'lunch' });

    expect(findOne(tree, 'form-item-qty-count').props.children).toBe(1);
    expect(findOne(tree, 'form-category').props.accessibilityLabel).toBe(
      strings.menu.itemCategoryLabel,
    );
    expect(findOne(tree, 'form-category').props.accessibilityRole).toBe(
      'radiogroup',
    );
    expect(
      findOne(tree, 'form-category-option-lunch').props.accessibilityState,
    ).toMatchObject({ selected: true });

    await act(async () => {
      findOne(tree, 'form-category-option-snacks').props.onPress();
    });

    expect(
      findOne(tree, 'form-category-option-snacks').props.accessibilityState,
    ).toMatchObject({ selected: true });
    expect(
      findOne(tree, 'form-category-option-lunch').props.accessibilityState,
    ).toMatchObject({ selected: false });
  });

  it('omits the All pseudo-category from the chips and falls back off the All tab', async () => {
    const { tree } = await renderModal({ defaultCategoryId: 'all' });

    expect(() => findOne(tree, 'form-category-option-all')).toThrow();
    expect(findOne(tree, 'form-category-option-breakfast')).toBeDefined();
    expect(findOne(tree, 'form-category-option-lunch')).toBeDefined();
    expect(
      findOne(tree, 'form-category-option-breakfast').props.accessibilityState,
    ).toMatchObject({ selected: true });
  });

  it('renders every category as an accessible radio chip without a dropdown', async () => {
    const { tree } = await renderModal();

    for (const category of MENU_CATEGORIES.filter(
      (candidate) => candidate.id !== 'all',
    )) {
      const chip = findOne(tree, `form-category-option-${category.id}`);
      expect(chip.props.accessibilityRole).toBe('radio');
      expect(chip.props.accessibilityLabel).toBe(category.label);
    }
  });

  it('clamps Quantity to the 1–20 stepper range', async () => {
    const drafts: ItemDraft[] = [];
    const { tree } = await renderModal({
      onSave: (draft) => {
        drafts.push(draft);
      },
    });

    const increment = () => findOne(tree, 'form-item-qty-increment');
    const decrement = () => findOne(tree, 'form-item-qty-decrement');

    expect(decrement().props.accessibilityState.disabled).toBe(true);
    for (
      let i = 0;
      i < 25 && !increment().props.accessibilityState.disabled;
      i += 1
    ) {
      await act(async () => {
        increment().props.onPress();
      });
    }
    expect(findOne(tree, 'form-item-qty-count').props.children).toBe(20);
    expect(increment().props.accessibilityState.disabled).toBe(true);

    await act(async () => {
      findOne(tree, 'form-item-name').props.onChangeText('Honey Tea');
      findOne(tree, 'form-item-description').props.onChangeText('Warm');
      findOne(tree, 'form-item-price').props.onChangeText('45');
    });
    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(drafts).toHaveLength(1);
    expect(drafts[0]!.minQuantity).toBe(20);
  });

  it('surfaces all inline errors at once on an empty submit', async () => {
    const drafts: ItemDraft[] = [];
    const { tree } = await renderModal({
      onSave: (draft) => {
        drafts.push(draft);
      },
    });

    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(findOne(tree, 'form-error-name').props.children).toBe(
      strings.menu.nameRequired,
    );
    expect(findOne(tree, 'form-error-price').props.children).toBe(
      strings.menu.priceRequired,
    );
    expect(findOne(tree, 'form-item-qty-count').props.children).toBe(1);
    expect(drafts).toHaveLength(0);
  });
  it('treats a whitespace-only name as empty', async () => {
    const { tree } = await renderModal();

    await act(async () => {
      findOne(tree, 'form-item-name').props.onChangeText('   ');
      findOne(tree, 'form-item-price').props.onChangeText('10');
    });
    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(findOne(tree, 'form-error-name').props.children).toBe(
      strings.menu.nameRequired,
    );
  });

  it('blocks zero and junk prices with specific messages', async () => {
    const { tree } = await renderModal();

    await act(async () => {
      findOne(tree, 'form-item-name').props.onChangeText('Tea');
      findOne(tree, 'form-item-price').props.onChangeText('0');
    });
    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });
    expect(findOne(tree, 'form-error-price').props.children).toBe(
      strings.menu.priceTooLow,
    );

    await act(async () => {
      findOne(tree, 'form-item-price').props.onChangeText('abc');
    });
    expect(() => findOne(tree, 'form-error-price')).toThrow();
  });

  it('explains an over-limit price immediately and disables Save', async () => {
    const { tree } = await renderModal();

    await act(async () => {
      findOne(tree, 'form-item-name').props.onChangeText('Tea');
      findOne(tree, 'form-item-price').props.onChangeText('501');
    });

    expect(findOne(tree, 'form-error-price').props.children).toBe(
      strings.menu.priceTooHigh,
    );
    expect(findOne(tree, 'form-save').props.disabled).toBe(true);
  });

  it('clears a field error as soon as the field is edited again', async () => {
    const { tree } = await renderModal();

    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });
    expect(findOne(tree, 'form-error-name')).toBeDefined();

    await act(async () => {
      findOne(tree, 'form-item-name').props.onChangeText('N');
    });
    expect(() => findOne(tree, 'form-error-name')).toThrow();
  });

  it('rejects a purely numeric name with a specific error', async () => {
    const drafts: ItemDraft[] = [];
    const { tree } = await renderModal({
      onSave: (draft) => {
        drafts.push(draft);
      },
    });

    await act(async () => {
      findOne(tree, 'form-item-name').props.onChangeText('123');
      findOne(tree, 'form-item-description').props.onChangeText('Warm');
      findOne(tree, 'form-item-price').props.onChangeText('45');
    });
    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(findOne(tree, 'form-error-name').props.children).toBe(
      strings.menu.nameNumeric,
    );
    expect(drafts).toHaveLength(0);
  });

  it('blocks duplicating an existing name within the same category', async () => {
    const drafts: ItemDraft[] = [];
    const existing = {
      id: 'seed-1',
      categoryId: 'lunch',
      name: 'Samosa',
      description: 'Fried pastry',
      price: 20,
      imageUrl: null,
      isAvailable: true,
      minQuantity: 1,
    };
    const { tree } = await renderModal({
      items: [existing],
      defaultCategoryId: 'lunch',
      onSave: (draft) => {
        drafts.push(draft);
      },
    });

    await act(async () => {
      findOne(tree, 'form-item-name').props.onChangeText('  samosa ');
      findOne(tree, 'form-item-description').props.onChangeText('Crunchy');
      findOne(tree, 'form-item-price').props.onChangeText('25');
    });
    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });
    expect(findOne(tree, 'form-error-name').props.children).toBe(
      strings.menu.nameDuplicate,
    );
    expect(drafts).toHaveLength(0);

    await act(async () => {
      findOne(tree, 'form-category-option-drinks').props.onPress();
    });
    expect(() => findOne(tree, 'form-error-name')).toThrow();
    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });
    expect(drafts).toHaveLength(1);
    expect(drafts[0]!.categoryId).toBe('drinks');
  });

  it('emits a full draft on save and closes after saving', async () => {
    const drafts: ItemDraft[] = [];
    let closeCalls = 0;
    const { tree } = await renderModal({
      defaultCategoryId: 'drinks',
      onSave: (draft) => {
        drafts.push(draft);
      },
      onClose: () => {
        closeCalls += 1;
      },
    });

    await act(async () => {
      findOne(tree, 'form-item-name').props.onChangeText('Cold Coffee');
      findOne(tree, 'form-item-description').props.onChangeText('Chilled');
      findOne(tree, 'form-item-price').props.onChangeText('60.49');
    });
    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toEqual({
      name: 'Cold Coffee',
      description: 'Chilled',
      price: 60.49,
      minQuantity: 1,
      categoryId: 'drinks',
      imagePreviewUri: undefined,
      removeImage: false,
    });

    expect(closeCalls).toBe(1);
  });

  it('adds only once when save is tapped twice in rapid succession', async () => {
    const drafts: ItemDraft[] = [];
    const { tree } = await renderModal({
      onSave: (draft) => {
        drafts.push(draft);
      },
    });

    await fillValidItem(tree);
    const save = findOne(tree, 'form-save');
    await act(async () => {
      save.props.onPress();
      save.props.onPress();
    });

    expect(drafts).toHaveLength(1);
  });

  it('discards the draft and resets fields after close and reopen', async () => {
    const session = await renderModal();

    await act(async () => {
      findOne(session.tree, 'form-item-name').props.onChangeText('DRAFT');
      findOne(session.tree, 'form-item-description').props.onChangeText(
        'stale text',
      );
      findOne(session.tree, 'form-item-price').props.onChangeText('99');
    });

    await session.setOpen(false);
    await session.setOpen(true);

    expect(findOne(session.tree, 'form-item-name').props.value).toBe('');
    expect(findOne(session.tree, 'form-item-description').props.value).toBe('');
    expect(findOne(session.tree, 'form-item-price').props.value).toBe('');
    expect(findOne(session.tree, 'form-item-qty-count').props.children).toBe(1);
    expect(() => findOne(session.tree, 'form-error-name')).toThrow();
  });

  it('prefills fields when editing an existing item', async () => {
    const existing = {
      id: 'masala-dosa',
      categoryId: 'breakfast',
      name: 'Masala Dosa',
      description: 'Crispy dosa',
      price: 50,
      imageUrl: null,
      isAvailable: true,
      minQuantity: 2,
    };
    const { tree } = await renderModal({ item: existing, isEdit: true });

    expect(findOne(tree, 'form-item-name').props.value).toBe('Masala Dosa');
    expect(findOne(tree, 'form-item-price').props.value).toBe('50');
    expect(findOne(tree, 'form-item-qty-count').props.children).toBe(2);
    expect(
      tree.root.findByProps({ children: strings.menu.editItemTitle }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.menu.saveItem }),
    ).toBeDefined();
  });

  it('keeps the edit labels if the mode prop flips while open', async () => {
    const session = await renderModal({ isEdit: true });
    expect(
      session.tree.root.findByProps({ children: strings.menu.saveItem }),
    ).toBeDefined();

    await act(async () => {
      session.tree.update(
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 0, bottom: 0, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 0, height: 0 },
          }}
        >
          <ThemeProvider>
            <ItemFormModal {...session.props} isEdit={false} />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });

    expect(
      session.tree.root.findByProps({ children: strings.menu.editItemTitle }),
    ).toBeDefined();
    expect(
      session.tree.root.findByProps({ children: strings.menu.saveItem }),
    ).toBeDefined();
    expect(
      session.tree.root.findAllByProps({ children: strings.menu.createItem }),
    ).toHaveLength(0);
  });

  it('keeps the typed draft when live category/data identity churns while open', async () => {
    const session = await renderModal();

    await act(async () => {
      findOne(session.tree, 'form-item-name').props.onChangeText('Honey Tea');
      findOne(session.tree, 'form-item-price').props.onChangeText('45');
    });

    const categoriesCopy = CATEGORIES.map((category) => ({ ...category }));
    const itemsCopy: NonNullable<ModalProps['items']> = [];
    await act(async () => {
      session.tree.update(
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 0, bottom: 0, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 0, height: 0 },
          }}
        >
          <ThemeProvider>
            <ItemFormModal
              {...session.props}
              categories={categoriesCopy}
              items={itemsCopy}
            />
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });

    expect(findOne(session.tree, 'form-item-name').props.value).toBe(
      'Honey Tea',
    );
    expect(findOne(session.tree, 'form-item-price').props.value).toBe('45');
  });

  describe('keyboard navigation', () => {
    it('uses "next" on the name and description fields and "done" on price', async () => {
      const { tree } = await renderModal();

      expect(findOne(tree, 'form-item-name').props.returnKeyType).toBe('next');
      expect(findOne(tree, 'form-item-description').props.returnKeyType).toBe(
        'next',
      );
      expect(findOne(tree, 'form-item-price').props.returnKeyType).toBe('done');
    });

    it('submits the form when Enter is pressed on the price field', async () => {
      const drafts: ItemDraft[] = [];
      const { tree } = await renderModal({
        onSave: (draft) => {
          drafts.push(draft);
        },
      });

      await act(async () => {
        findOne(tree, 'form-item-name').props.onChangeText('Honey Tea');
        findOne(tree, 'form-item-description').props.onChangeText(
          'Warm honey tea',
        );
        findOne(tree, 'form-item-price').props.onChangeText('45');
      });

      await act(async () => {
        findOne(tree, 'form-item-price').props.onSubmitEditing();
      });

      expect(drafts).toHaveLength(1);
      expect(drafts[0]?.name).toBe('Honey Tea');
    });

    it('selects price text on focus for quick replacement', async () => {
      const { tree } = await renderModal();

      expect(findOne(tree, 'form-item-price').props.selectTextOnFocus).toBe(
        true,
      );
    });
  });

  describe('photo', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      mockRemoteSyncEnabled.mockReturnValue(true);
      mockPickMenuImage.mockResolvedValue(PREPARED_PHOTO);
    });

    it('hides the picker and explains why when menu sync is off', async () => {
      mockRemoteSyncEnabled.mockReturnValue(false);

      const { tree } = await renderModal({
        item: ITEM_WITH_PHOTO,
        isEdit: true,
      });

      expect(() => findOne(tree, 'form-item-photo-pick')).toThrow();
      expect(() => findOne(tree, 'form-item-photo-preview')).toThrow();
      expect(findOne(tree, 'form-item-photo-sync-off')).toBeDefined();
      expect(() => findOne(tree, 'form-item-photo-hint')).toThrow();
    });

    it('shows a photo placeholder and upload button when a new item has no photo', async () => {
      const { tree } = await renderModal();

      expect(findOne(tree, 'form-item-photo-pick')).toBeDefined();
      expect(findOne(tree, 'form-item-photo-empty').props.children).toBe(
        strings.menu.itemPhotoEmpty,
      );
      expect(() => findOne(tree, 'form-item-photo-preview')).toThrow();
      expect(
        tree.root.findAllByProps({ testID: 'lucide-icon-Upload' }).length,
      ).toBe(0);
    });

    it('shows the accepted photo formats below the row', async () => {
      const { tree } = await renderModal();

      expect(findOne(tree, 'form-item-photo-hint').props.children).toBe(
        strings.menu.itemPhotoAddFormats,
      );
    });

    it('dashes the upload button without nesting the caption inside it', async () => {
      const { tree } = await renderModal();

      const button = findOne(tree, 'form-item-photo-pick');
      const hints = button.findAll(
        (node) =>
          node.props.testID === 'form-item-photo-hint' &&
          typeof node.type === 'string',
      );
      expect(hints).toHaveLength(0);
      const resolvedStyle =
        typeof button.props.style === 'function'
          ? button.props.style({ pressed: false })
          : button.props.style;
      expect(([] as { borderStyle?: string }[]).concat(resolvedStyle)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ borderStyle: 'dashed' }),
        ]),
      );
    });

    it('shows the existing photo with a change button and format hint', async () => {
      const { tree } = await renderModal({
        item: ITEM_WITH_PHOTO,
        isEdit: true,
      });

      expect(findOne(tree, 'form-item-photo-preview')).toBeDefined();
      expect(() => findOne(tree, 'form-item-photo-empty')).toThrow();
      expect(findOne(tree, 'form-item-photo-change')).toBeDefined();
      expect(findOne(tree, 'form-item-photo-hint').props.children).toBe(
        strings.menu.itemPhotoAddFormats,
      );
      expect(
        tree.root.findAllByProps({ testID: 'lucide-icon-Upload' }).length,
      ).toBe(0);
    });

    it('shows an image remove control over the preview', async () => {
      const { tree } = await renderModal({
        item: ITEM_WITH_PHOTO,
        isEdit: true,
      });

      expect(() => findOne(tree, 'form-item-photo-pick')).toThrow();
      expect(findOne(tree, 'form-item-photo-change')).toBeDefined();
      expect(
        tree.root.findAllByProps({ testID: 'form-item-photo-replace' }).length,
      ).toBe(0);
      expect(findOne(tree, 'form-item-photo-remove')).toBeDefined();
    });

    it('uses the photo button as the only picker target', async () => {
      const { tree } = await renderModal({
        item: ITEM_WITH_PHOTO,
        isEdit: true,
      });

      expect(() => findOne(tree, 'form-item-photo-pick')).toThrow();
      expect(findOne(tree, 'form-item-photo-change')).toBeDefined();
    });

    it('opens the picker from the upload button whether or not a photo exists', async () => {
      const withPhoto = await renderModal({
        item: ITEM_WITH_PHOTO,
        isEdit: true,
      });
      await act(async () => {
        findOne(withPhoto.tree, 'form-item-photo-change').props.onPress();
      });
      expect(mockPickMenuImage).toHaveBeenCalledTimes(1);

      const withoutPhoto = await renderModal();
      await act(async () => {
        findOne(withoutPhoto.tree, 'form-item-photo-pick').props.onPress();
      });
      expect(mockPickMenuImage).toHaveBeenCalledTimes(2);
    });

    it('fills the preview tile with a cover crop', async () => {
      const { tree } = await renderModal({
        item: ITEM_WITH_PHOTO,
        isEdit: true,
      });

      expect(findOne(tree, 'form-item-photo-preview').props.resizeMode).toBe(
        'cover',
      );
    });

    it('previews the local photo immediately after picking', async () => {
      const { tree } = await renderModal();

      await act(async () => {
        findOne(tree, 'form-item-photo-pick').props.onPress();
      });

      expect(mockPickMenuImage).toHaveBeenCalledTimes(1);
      expect(findOne(tree, 'form-item-photo-preview').props.source).toEqual({
        uri: PREPARED_PHOTO.uri,
      });
    });

    it('leaves the form untouched when the chef cancels the picker', async () => {
      mockPickMenuImage.mockResolvedValue(null);
      const drafts: ItemDraft[] = [];
      const { tree } = await renderModal({
        onSave: (draft) => {
          drafts.push(draft);
        },
      });
      await fillValidItem(tree);

      await act(async () => {
        findOne(tree, 'form-item-photo-pick').props.onPress();
      });
      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });

      expect(() => findOne(tree, 'form-item-photo-preview')).toThrow();
      expect(drafts[0]?.imagePreviewUri).toBeUndefined();
    });

    it('carries the prepared photo in the draft for a new item', async () => {
      const drafts: ItemDraft[] = [];
      const { tree } = await renderModal({
        onSave: (d) => {
          drafts.push(d);
        },
      });

      await act(async () => {
        findOne(tree, 'form-item-photo-pick').props.onPress();
      });
      await fillValidItem(tree);
      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });

      expect(drafts[0]?.imagePreviewUri).toBe(PREPARED_PHOTO.uri);
    });

    it('allows saving an item without a photo', async () => {
      const drafts: ItemDraft[] = [];
      const { tree } = await renderModal({
        onSave: (d) => {
          drafts.push(d);
        },
      });

      await fillValidItem(tree);

      expect(findOne(tree, 'form-save').props.disabled).toBe(false);
      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });
      expect(drafts).toHaveLength(1);
      expect(drafts[0]?.imagePreviewUri).toBeUndefined();
    });

    it('replaces an existing photo with the newly picked one', async () => {
      const drafts: ItemDraft[] = [];
      const { tree } = await renderModal({
        item: ITEM_WITH_PHOTO,
        isEdit: true,
        onSave: (d) => {
          drafts.push(d);
        },
      });

      await act(async () => {
        findOne(tree, 'form-item-photo-change').props.onPress();
      });

      expect(findOne(tree, 'form-item-photo-preview').props.source).toEqual({
        uri: PREPARED_PHOTO.uri,
      });
      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });
      expect(drafts[0]?.imagePreviewUri).toBe(PREPARED_PHOTO.uri);
    });

    it('clears the preview and marks the saved photo for removal when × is pressed', async () => {
      const drafts: ItemDraft[] = [];
      const { tree } = await renderModal({
        item: ITEM_WITH_PHOTO,
        isEdit: true,
        onSave: (draft) => {
          drafts.push(draft);
        },
      });
      await act(async () => {
        findOne(tree, 'form-item-photo-remove').props.onPress();
      });
      expect(() => findOne(tree, 'form-item-photo-preview')).toThrow();
      expect(findOne(tree, 'form-item-photo-pick')).toBeDefined();
      await fillValidItem(tree);
      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });
      expect(drafts[0]?.removeImage).toBe(true);
    });

    it('leaves a stored photo alone when the chef saves without touching it', async () => {
      const drafts: ItemDraft[] = [];
      const { tree } = await renderModal({
        item: ITEM_WITH_PHOTO,
        isEdit: true,
        onSave: (d) => {
          drafts.push(d);
        },
      });

      await fillValidItem(tree);
      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });

      expect(mockPickMenuImage).not.toHaveBeenCalled();
      expect(drafts[0]?.imagePreviewUri).toBeUndefined();
    });

    it('shows the picker error but still allows saving without a photo', async () => {
      mockPickMenuImage.mockRejectedValue(
        new Error(
          'Photo library permission is required to add or replace a photo.',
        ),
      );
      const drafts: ItemDraft[] = [];
      const { tree } = await renderModal({
        onSave: (d) => {
          drafts.push(d);
        },
      });
      await fillValidItem(tree);

      await act(async () => {
        findOne(tree, 'form-item-photo-pick').props.onPress();
      });

      expect(findOne(tree, 'form-item-photo-error')).toBeDefined();
      expect(() => findOne(tree, 'form-item-photo-preview')).toThrow();
      expect(findOne(tree, 'form-save').props.disabled).toBe(false);
      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });
      expect(drafts).toHaveLength(1);
    });

    it('clears a stale photo error once a pick succeeds', async () => {
      mockPickMenuImage.mockRejectedValueOnce(new Error('nope'));
      const { tree } = await renderModal();

      await act(async () => {
        findOne(tree, 'form-item-photo-pick').props.onPress();
      });
      expect(findOne(tree, 'form-item-photo-error')).toBeDefined();

      await act(async () => {
        findOne(tree, 'form-item-photo-pick').props.onPress();
      });
      expect(() => findOne(tree, 'form-item-photo-error')).toThrow();
      expect(findOne(tree, 'form-item-photo-preview')).toBeDefined();
    });

    it('resets pending photo state when reopened for another item', async () => {
      const { tree, setOpen } = await renderModal({
        item: ITEM_WITH_PHOTO,
        isEdit: true,
      });

      await act(async () => {
        findOne(tree, 'form-item-photo-change').props.onPress();
      });
      await setOpen(false);
      await setOpen(true);

      expect(findOne(tree, 'form-item-photo-preview').props.source).toEqual({
        uri: 'https://firebasestorage.googleapis.com/v0/b/canteen-bucket/o/menu-items%2Fcustom-lunch-1.jpg?alt=media',
      });
    });

    it('still offers the tile for an existing item with no stored photo', async () => {
      mockRemoteSyncEnabled.mockReturnValue(true);
      const { tree } = await renderModal({
        item: { ...ITEM_WITH_PHOTO, imageUrl: null },
        isEdit: true,
      });

      expect(findOne(tree, 'form-item-photo-pick')).toBeDefined();
      expect(() => findOne(tree, 'form-item-photo-preview')).toThrow();
    });
  });

  describe('photo upload', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      mockRemoteSyncEnabled.mockReturnValue(true);
      mockPickMenuImage.mockResolvedValue(PREPARED_PHOTO);
    });

    it('answers the tap with a spinner while the photo is being read', async () => {
      let release: (photo: typeof PREPARED_PHOTO) => void = () => {};
      mockPickMenuImage.mockReturnValue(
        new Promise((resolve) => {
          release = resolve;
        }),
      );
      const { tree } = await renderModal();

      await act(async () => {
        findOne(tree, 'form-item-photo-pick').props.onPress();
      });

      expect(findOne(tree, 'form-item-photo-busy')).toBeDefined();
      expect(findOne(tree, 'form-item-photo-pick').props.disabled).toBe(true);

      await act(async () => {
        release(PREPARED_PHOTO);
      });

      expect(() => findOne(tree, 'form-item-photo-busy')).toThrow();
      expect(findOne(tree, 'form-item-photo-change').props.disabled).toBe(
        false,
      );
      expect(findOne(tree, 'form-item-photo-preview')).toBeDefined();
    });

    it('disables only Save while the selected image is being processed', async () => {
      let release: (photo: typeof PREPARED_PHOTO) => void = () => {};
      mockPickMenuImage.mockReturnValue(
        new Promise((resolve) => {
          release = resolve;
        }),
      );
      const onSave = jest.fn();
      const { tree } = await renderModal({ onSave });
      await fillValidItem(tree);

      await act(async () => {
        findOne(tree, 'form-item-photo-pick').props.onPress();
      });

      expect(findOne(tree, 'form-save').props.disabled).toBe(true);
      expect(findOne(tree, 'form-item-name').props.editable).not.toBe(false);
      expect(findOne(tree, 'form-cancel').props.disabled).not.toBe(true);
      await act(async () => {
        findOne(tree, 'form-item-price').props.onSubmitEditing();
      });
      expect(onSave).not.toHaveBeenCalled();

      await act(async () => {
        release(PREPARED_PHOTO);
      });

      expect(findOne(tree, 'form-save').props.disabled).toBe(false);
    });

    it('clears the spinner when the chef backs out of the picker', async () => {
      let release: (photo: null) => void = () => {};
      mockPickMenuImage.mockReturnValue(
        new Promise((resolve) => {
          release = resolve;
        }),
      );
      const { tree } = await renderModal();

      await act(async () => {
        findOne(tree, 'form-item-photo-pick').props.onPress();
      });
      expect(findOne(tree, 'form-item-photo-busy')).toBeDefined();

      await act(async () => {
        release(null);
      });

      expect(() => findOne(tree, 'form-item-photo-busy')).toThrow();
      expect(() => findOne(tree, 'form-item-photo-preview')).toThrow();
    });

    async function pickAndSave(
      onSave: Parameters<typeof ItemFormModal>[0]['onSave'],
      onClose: () => void = () => {},
    ) {
      const { tree } = await renderModal({ onSave, onClose });
      await act(async () => {
        findOne(tree, 'form-item-photo-pick').props.onPress();
      });
      await fillValidItem(tree);
      return tree;
    }

    it('shows loading on the save button while the upload is in flight', async () => {
      let settle: ((result: ItemSaveResult) => void) | undefined;
      const tree = await pickAndSave(
        () => new Promise<ItemSaveResult>((resolve) => (settle = resolve)),
      );

      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });

      expect(findOne(tree, 'form-item-photo-preview')).toBeDefined();
      expect(findOne(tree, 'form-save').props.disabled).toBe(true);
      expect(findOne(tree, 'form-item-name').props.editable).not.toBe(false);
      expect(findOne(tree, 'form-cancel').props.disabled).not.toBe(true);
      expect(() => findOne(tree, 'form-item-photo-busy')).toThrow();
      expect(findOne(tree, 'form-item-photo-change').props.disabled).toBe(
        false,
      );

      await act(async () => {
        settle?.({
          photoUrl:
            'https://firebasestorage.googleapis.com/v0/b/canteen-bucket/o/menu-items%2Fcustom-lunch-1.jpg?alt=media',
          photoError: null,
        });
      });

      expect(findOne(tree, 'form-save').props.disabled).toBe(false);
    });

    it('closes as soon as the upload is confirmed', async () => {
      const onClose = jest.fn();
      const tree = await pickAndSave(
        () =>
          Promise.resolve({
            photoUrl:
              'https://firebasestorage.googleapis.com/v0/b/canteen-bucket/o/menu-items%2Fcustom-lunch-1.jpg?alt=media',
            photoError: null,
          }),
        onClose,
      );

      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('hands a rejected upload back to the form instead of closing it', async () => {
      const onClose = jest.fn();
      const tree = await pickAndSave(() =>
        Promise.resolve({
          photoUrl: null,
          photoError: 'That photo could not be uploaded.',
        }),
      );

      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });

      expect(onClose).not.toHaveBeenCalled();
      expect(findOne(tree, 'form-item-photo-error').props.children).toBe(
        'That photo could not be uploaded.',
      );
      expect(findOne(tree, 'form-item-photo-preview')).toBeDefined();
      expect(findOne(tree, 'form-save').props.disabled).toBe(false);
    });

    it('closes when nothing was stored remotely', async () => {
      const onClose = jest.fn();
      const tree = await pickAndSave(
        () => Promise.resolve({ photoUrl: null, photoError: null }),
        onClose,
      );

      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('shows loading while saving without a photo', async () => {
      let settle: ((result: ItemSaveResult) => void) | undefined;
      const onSave = jest.fn(
        () =>
          new Promise<ItemSaveResult>((resolve) => {
            settle = resolve;
          }),
      );
      const onClose = jest.fn();
      const { tree } = await renderModal({
        onSave,
        onClose,
        item: ITEM_WITH_PHOTO,
        isEdit: true,
      });

      await fillValidItem(tree);
      await act(async () => {
        findOne(tree, 'form-save').props.onPress();
      });

      expect(onSave).toHaveBeenCalledTimes(1);
      expect(findOne(tree, 'form-save').props.disabled).toBe(true);
      expect(onClose).not.toHaveBeenCalled();

      await act(async () => {
        settle?.({ photoUrl: null, photoError: null });
      });

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
