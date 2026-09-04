import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { TICKET_CATEGORIES } from '../../types';
import { ReportIssueModal } from './ReportIssueModal';
import { pressSelectTrigger } from '../../../../components/AppSelect/testing';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));

const safeArea = (children: React.ReactNode) => (
  <SafeAreaProvider
    initialMetrics={{
      insets: { top: 0, bottom: 0, left: 0, right: 0 },
      frame: { x: 0, y: 0, width: 0, height: 0 },
    }}
  >
    <ThemeProvider>{children}</ThemeProvider>
  </SafeAreaProvider>
);

function resolvingSubmit(): jest.Mock {
  return jest.fn(() => Promise.resolve(true));
}

async function renderModal(
  props: Partial<{
    visible: boolean;
    onClose: jest.Mock;
    onSubmit: jest.Mock;
    mode: 'report' | 'edit';
    initialValues: {
      title: string;
      location: string;
      category: string;
      description?: string;
    };
  }> = {},
) {
  const onClose = props.onClose ?? jest.fn();
  const onSubmit = props.onSubmit ?? resolvingSubmit();
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      safeArea(
        <ReportIssueModal
          visible={props.visible ?? true}
          onClose={onClose}
          onSubmit={onSubmit}
          mode={props.mode}
          initialValues={
            props.initialValues as
              | {
                  title: string;
                  location: string;
                  category: 'electrician';
                  description?: string;
                }
              | undefined
          }
        />,
      ),
    );
  });
  return { tree, onClose, onSubmit };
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

function press(node: { props: { onPress?: () => void } }) {
  return act(async () => {
    node.props.onPress?.();
  });
}

function changeText(
  tree: renderer.ReactTestRenderer,
  testID: string,
  text: string,
) {
  return act(async () => {
    findOne(tree, testID).props.onChangeText(text);
  });
}

describe('ReportIssueModal', () => {
  it('renders heading, labelled fields with placeholders, and default category', async () => {
    const { tree } = await renderModal();
    const labels = tree.root
      .findAllByType(Text)
      .flatMap((node) => node.props.children);
    expect(labels).toContain(strings.tickets.reportTitle);
    expect(labels).toContain(strings.tickets.descriptionLabel);
    expect(findOne(tree, 'report-title').props.placeholder).toBe(
      strings.tickets.titlePlaceholder,
    );
    expect(findOne(tree, 'report-location').props.placeholder).toBe(
      strings.tickets.locationPlaceholder,
    );
    // Trigger shows the default category label (electrician).
    const trigger = findOne(tree, 'report-category');
    const triggerText = trigger.findAllByType(Text)[0]?.props.children;
    const defaultCategory = TICKET_CATEGORIES.find(
      (c) => c.id === 'electrician',
    );
    expect(triggerText).toContain(defaultCategory!.label);
    // All four options exist when the select opens.
    await pressSelectTrigger(tree, 'report-category');
    for (const category of TICKET_CATEGORIES.filter((c) => c.id !== 'all')) {
      expect(exists(tree, `report-category-option-${category.id}`)).toBe(true);
    }
  });

  it('blocks submit and keeps the dialog open when fields are blank', async () => {
    const { tree, onSubmit } = await renderModal();
    await press(findOne(tree, 'report-submit'));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(exists(tree, 'report-error-title')).toBe(true);
    expect(exists(tree, 'report-error-location')).toBe(true);
    expect(exists(tree, 'report-modal')).toBe(true);
  });

  it('treats whitespace-only input as blank', async () => {
    const { tree, onSubmit } = await renderModal();
    await changeText(tree, 'report-title', '   ');
    await changeText(tree, 'report-location', ' \u00A0 ');
    await changeText(tree, 'report-description', '   ');
    await press(findOne(tree, 'report-submit'));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(exists(tree, 'report-error-location')).toBe(true);
  });

  it('clears a field error as the user types into it', async () => {
    const { tree } = await renderModal();
    await press(findOne(tree, 'report-submit'));
    expect(exists(tree, 'report-error-title')).toBe(true);

    await changeText(tree, 'report-title', 'Fan noisy');
    expect(exists(tree, 'report-error-title')).toBe(false);
  });

  it('selects a different category from the options list', async () => {
    const { tree, onSubmit } = await renderModal();
    await pressSelectTrigger(tree, 'report-category');
    await press(findOne(tree, 'report-category-option-plumber'));
    await changeText(tree, 'report-title', 'Leaky tap');
    await changeText(tree, 'report-location', 'Kitchen');
    await changeText(tree, 'report-description', 'Water dripping');
    await press(findOne(tree, 'report-submit'));

    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Leaky tap',
      location: 'Kitchen',
      category: 'plumber',
      description: 'Water dripping',
    });
  });

  it('submits trimmed values on valid input and closes via parent', async () => {
    const { tree, onSubmit } = await renderModal();
    await changeText(tree, 'report-title', '  Fan noisy  ');
    await changeText(tree, 'report-location', ' Block C / Room 9 ');
    await changeText(tree, 'report-description', ' Wobbling ');
    await press(findOne(tree, 'report-submit'));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Fan noisy',
      location: 'Block C / Room 9',
      category: 'electrician',
      description: 'Wobbling',
    });
  });

  it('shows an inline error and stays open when submit fails', async () => {
    const failing = jest.fn(() => Promise.resolve(false));
    const { tree } = await renderModal({ onSubmit: failing });
    await changeText(tree, 'report-title', 'Fan noisy');
    await changeText(tree, 'report-location', 'Room 9');
    await changeText(tree, 'report-description', 'Wobbling');
    await press(findOne(tree, 'report-submit'));

    expect(exists(tree, 'report-modal')).toBe(true);
    const error = findOne(tree, 'report-error-submit');
    expect(error.findByType(Text).props.children).toBe(
      strings.tickets.reportFailed,
    );
    expect(failing).toHaveBeenCalledTimes(1);
  });

  it('prefills and relabels itself in edit mode', async () => {
    const onSubmit = resolvingSubmit();
    const { tree } = await renderModal({
      mode: 'edit',
      initialValues: {
        title: 'Fan noisy',
        location: 'Block C / Room 9',
        category: 'plumber',
      },
      onSubmit,
    });

    const labels = tree.root
      .findAllByType(Text)
      .flatMap((node) => node.props.children);
    expect(labels).toContain(strings.tickets.editTitle);
    expect(labels).toContain(strings.tickets.saveChanges);
    expect(findOne(tree, 'report-title').props.value).toBe('Fan noisy');
    expect(findOne(tree, 'report-location').props.value).toBe(
      'Block C / Room 9',
    );

    await changeText(tree, 'report-location', 'Block C / Room 12');
    await changeText(tree, 'report-description', 'Updated details');
    await press(findOne(tree, 'report-submit'));
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Fan noisy',
      location: 'Block C / Room 12',
      category: 'plumber',
      description: 'Updated details',
    });
  });

  it('cancel discards the draft without submitting', async () => {
    const { tree, onClose, onSubmit } = await renderModal();
    await changeText(tree, 'report-title', 'Something');
    await press(findOne(tree, 'report-cancel'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows no-changes error in edit mode when fields are unchanged', async () => {
    const onSubmit = resolvingSubmit();
    const { tree } = await renderModal({
      mode: 'edit',
      initialValues: {
        title: 'Fan noisy',
        location: 'Block C / Room 9',
        category: 'electrician',
        description: 'Description only',
      },
      onSubmit,
    });

    await changeText(tree, 'report-description', 'Description only');
    await press(findOne(tree, 'report-submit'));

    expect(onSubmit).not.toHaveBeenCalled();
    const error = findOne(tree, 'report-error-submit');
    expect(error.findByType(Text).props.children).toBe(
      strings.tickets.noChanges,
    );
  });

  it('clears a cancelled draft so reopening starts a fresh blank Add form', async () => {
    const session = await makeReopenable();
    // First session: type something, then the parent closes it (Cancel).
    await changeText(session.tree, 'report-title', 'Draft');
    await session.rerender(false);
    // Parent reopens: the previously typed draft must not leak into the new form.
    const reopened = await session.rerender(true);
    expect(findOne(reopened, 'report-title').props.value).toBe('');
  });

  it('clears the form after a successful submit so the next report starts fresh', async () => {
    const session = await makeReopenable();
    await changeText(session.tree, 'report-title', 'Done ticket');
    await changeText(session.tree, 'report-location', 'Block C / Room 9');
    await press(findOne(session.tree, 'report-submit'));
    await session.rerender(false);
    const reopened = await session.rerender(true);
    expect(findOne(reopened, 'report-title').props.value).toBe('');
    expect(findOne(reopened, 'report-location').props.value).toBe('');
  });

  it('loads the edited ticket fresh when edit mode reopens over a report draft', async () => {
    const session = await makeReopenable();
    await changeText(session.tree, 'report-title', 'Stale draft');
    await session.rerender(false);
    const reopened = await session.rerender(true, {
      mode: 'edit',
      initialValues: {
        title: 'Fan noisy',
        location: 'Block C / Room 9',
        category: 'electrician' as const,
      },
    });
    expect(findOne(reopened, 'report-title').props.value).toBe('Fan noisy');
  });

  it('opens a fresh blank Add form after a previous Edit session, without leaking the edited values', async () => {
    const session = await makeReopenable();
    // Open in edit mode so the form is populated with the ticket's values.
    await session.rerender(false);
    await session.rerender(true, {
      mode: 'edit',
      initialValues: {
        title: 'Fan noisy',
        location: 'Block C / Room 9',
        category: 'electrician' as const,
        description: 'A long description',
      },
    });
    expect(findOne(session.tree, 'report-title').props.value).toBe('Fan noisy');
    // Close, then reopen the same modal as a fresh report (Add) form.
    await session.rerender(false);
    const reopened = await session.rerender(true, { mode: 'report' });
    expect(findOne(reopened, 'report-title').props.value).toBe('');
    expect(findOne(reopened, 'report-location').props.value).toBe('');
    expect(findOne(reopened, 'report-description').props.value).toBe('');
  });

  // Small harness to exercise the open effect through prop changes.
  async function makeReopenable() {
    let tree!: renderer.ReactTestRenderer;
    const onClose = jest.fn();
    const onSubmit = resolvingSubmit();
    const renderAt = async (
      isVisible: boolean,
      overrides: {
        mode?: 'report' | 'edit';
        initialValues?: {
          title: string;
          location: string;
          category: 'electrician';
          description?: string;
        };
      } = {},
    ) => {
      await act(async () => {
        tree.update(
          safeArea(
            <ReportIssueModal
              visible={isVisible}
              onClose={onClose}
              onSubmit={onSubmit}
              mode={overrides.mode}
              initialValues={
                overrides.initialValues as
                  | {
                      title: string;
                      location: string;
                      category: 'electrician';
                      description?: string;
                    }
                  | undefined
              }
            />,
          ),
        );
      });
      return tree;
    };
    await act(async () => {
      tree = renderer.create(
        safeArea(
          <ReportIssueModal visible onClose={onClose} onSubmit={onSubmit} />,
        ),
      );
    });
    return {
      tree,
      closeButton: () => {
        const all = tree.root.findAll(
          (node) => node.props.testID === 'report-cancel',
        );
        if (all.length === 0) {
          throw new Error('No cancel button');
        }
        return all[0]!;
      },
      rerender: renderAt,
    };
  }

  it('renders nothing interactive when closed', async () => {
    const { tree } = await renderModal({ visible: false });
    expect(exists(tree, 'report-title')).toBe(false);
  });

  describe('keyboard navigation', () => {
    it('uses "next" on title/location and "done" on description', async () => {
      const { tree } = await renderModal();

      expect(findOne(tree, 'report-title').props.returnKeyType).toBe('next');
      expect(findOne(tree, 'report-location').props.returnKeyType).toBe('next');
      expect(findOne(tree, 'report-description').props.returnKeyType).toBe(
        'done',
      );
    });

    it('selects title text on focus for quick replacement', async () => {
      const { tree } = await renderModal();

      expect(findOne(tree, 'report-title').props.selectTextOnFocus).toBe(true);
    });

    it('submits the form when Enter is pressed on the description field', async () => {
      const { tree, onSubmit } = await renderModal();

      await changeText(tree, 'report-title', 'Broken light');
      await changeText(tree, 'report-location', 'Corridor 3');
      await act(async () => {
        findOne(tree, 'report-description').props.onSubmitEditing();
      });

      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Broken light' }),
      );
    });
  });

  it('does not close when tapping the backdrop', async () => {
    const { tree, onClose } = await renderModal();
    await press(findOne(tree, 'bottom-sheet-overlay'));
    expect(onClose).not.toHaveBeenCalled();
    expect(exists(tree, 'report-modal')).toBe(true);
  });

  it('accepts title and location up to 50 characters', async () => {
    const { tree, onSubmit } = await renderModal();
    await changeText(tree, 'report-title', 'Fan'.repeat(16) + 'Fa');
    await changeText(tree, 'report-location', 'Block'.repeat(10));
    await press(findOne(tree, 'report-submit'));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(exists(tree, 'report-error-title')).toBe(false);
    expect(exists(tree, 'report-error-location')).toBe(false);
  });

  it('keeps the submit button enabled even with blank fields', async () => {
    const { tree } = await renderModal();
    const submit = findOne(tree, 'report-submit');
    expect(submit.props.disabled).toBe(false);
  });
});
