import { act } from 'react';
import { TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import strings from '../../../../constants/strings.json';
import { fonts } from '../../../../theme/fonts';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { MENU_CATEGORIES } from '../../data/menuData';
import { ItemFormModal, type ItemDraft } from './ItemFormModal';
import { pressSelectTrigger } from '../../../../components/AppSelect/testing';

const CATEGORIES = MENU_CATEGORIES;

interface ModalProps {
  visible: boolean;
  categories: typeof CATEGORIES;
  items?: Parameters<typeof ItemFormModal>[0]['items'];
  defaultCategoryId?: string;
  item?: Parameters<typeof ItemFormModal>[0]['item'];
  isEdit?: boolean;
  onSave: (draft: ItemDraft) => void;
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

  it('shows the Add New Item title in the heading font and every field', async () => {
    const { tree } = await renderModal();

    expect(findOne(tree, 'item-form-modal')).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.menu.addItemTitle }).props.style
        .fontFamily,
    ).toBe(fonts.bold);
    for (const testID of [
      'form-item-name',
      'form-item-description',
      'form-item-price',
      'form-item-min-qty',
      'form-category',
      'form-cancel',
      'form-save',
    ]) {
      expect(findOne(tree, testID)).toBeDefined();
    }
  });

  it('defaults Min Qty to 1 and the category to the active tab', async () => {
    const { tree } = await renderModal({ defaultCategoryId: 'lunch' });

    expect(findOne(tree, 'form-item-min-qty-count').props.children).toBe(1);
    expect(findOne(tree, 'form-category').props.accessibilityLabel).toBe(
      strings.menu.itemCategoryLabel,
    );

    await pressSelectTrigger(tree, 'form-category');
    await act(async () => {
      findOne(tree, 'form-category-option-snacks').props.onPress();
    });
    expect(() => findOne(tree, 'form-category-option-snacks')).toThrow();

    // Reopen the picker to verify the selection stuck.
    await pressSelectTrigger(tree, 'form-category');
    const selectedOption = findOne(tree, 'form-category-option-snacks');
    expect(
      selectedOption.findAllByProps({ name: 'check' }).length,
    ).toBeGreaterThan(0);
    expect(
      findOne(tree, 'form-category-option-lunch').findAllByProps({
        name: 'check',
      }),
    ).toHaveLength(0);
  });

  it('omits the All pseudo-category from the dropdown and falls back off the All tab', async () => {
    // Opened while the browsing tab is "All": the form must not offer it as
    // a real bucket to file an item under, and defaults to a real category.
    const { tree } = await renderModal({ defaultCategoryId: 'all' });

    await pressSelectTrigger(tree, 'form-category');
    expect(() => findOne(tree, 'form-category-option-all')).toThrow();
    expect(findOne(tree, 'form-category-option-breakfast')).toBeDefined();
    expect(findOne(tree, 'form-category-option-lunch')).toBeDefined();
  });

  it('closes the category dropdown when another form field is focused', async () => {
    const { tree } = await renderModal();

    for (const field of [
      'form-item-name',
      'form-item-description',
      'form-item-price',
    ]) {
      await pressSelectTrigger(tree, 'form-category');
      expect(findOne(tree, 'form-category-option-breakfast')).toBeDefined();

      await act(async () => {
        findOne(tree, field).props.onFocus();
      });

      expect(() => findOne(tree, 'form-category-option-breakfast')).toThrow();
      expect(
        findOne(tree, 'form-category').props.accessibilityState,
      ).toMatchObject({ expanded: false });
    }
  });

  it('clamps Min Qty to the 1–20 stepper range', async () => {
    const drafts: ItemDraft[] = [];
    const { tree } = await renderModal({
      onSave: (draft) => {
        drafts.push(draft);
      },
    });

    const increment = () => findOne(tree, 'form-item-min-qty-increment');
    const decrement = () => findOne(tree, 'form-item-min-qty-decrement');

    // "−" is disabled at the floor of 1.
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
    expect(findOne(tree, 'form-item-min-qty-count').props.children).toBe(20);
    // "+" is disabled at the ceiling of 20.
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
    expect(() => findOne(tree, 'form-error-min-qty')).toThrow();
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

    // The sanitizer strips letters, leaving "" — error cleared on edit.
    await act(async () => {
      findOne(tree, 'form-item-price').props.onChangeText('abc');
    });
    expect(() => findOne(tree, 'form-error-price')).toThrow();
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

    // Moving the item to another category clears the duplicate and saves.
    await pressSelectTrigger(tree, 'form-category');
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

  it('emits a full draft on save and closes via cancel', async () => {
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
      maxQuantity: 20,
      categoryId: 'drinks',
    });

    await act(async () => {
      findOne(tree, 'form-cancel').props.onPress();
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
    expect(
      findOne(session.tree, 'form-item-min-qty-count').props.children,
    ).toBe(1);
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
    expect(findOne(tree, 'form-item-min-qty-count').props.children).toBe(2);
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

    // Simulate the moment Cancel/Save is pressed: the parent resets its
    // mode state while the sheet is still animating out. The open-time
    // snapshot must keep the labels on "Edit Item"/"Save" until it unmounts.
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

    // A realtime snapshot delivers a fresh array reference with identical
    // content — it must not clear the chef's typed draft.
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
});
