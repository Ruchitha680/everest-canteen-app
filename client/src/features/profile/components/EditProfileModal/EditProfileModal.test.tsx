import { act } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import renderer from 'react-test-renderer';

const mockSaveProfileEdits = jest.fn();

jest.mock('../../services/profileService', () => ({
  saveProfileEdits: (...args: unknown[]) =>
    mockSaveProfileEdits(...(args as [unknown])),
}));

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { getTheme } from '../../../../theme/theme';
import type { ProfileView } from '../../types';
import { EditProfileModal } from './EditProfileModal';
import { createStyles } from './EditProfileModal.styles';
import { NAME_MAX_LENGTH } from '../../../../utils/validation';

const PROFILE: ProfileView = {
  role: 'user',
  uid: 'uid-1',
  initial: 'D',
  displayName: 'Test Member',
  email: 'member@everest.engineering',
  phoneNumber: '+911234567890',
};

async function renderModal(
  overrides: Partial<Parameters<typeof EditProfileModal>[0]> = {},
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <EditProfileModal
          visible={true}
          profile={PROFILE}
          onClose={overrides.onClose ?? jest.fn()}
          onSaved={overrides.onSaved ?? jest.fn()}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

function inputByTestId(
  tree: renderer.ReactTestRenderer,
  testID: string,
): renderer.ReactTestInstance {
  const matches = tree.root.findAllByProps({ testID });
  const input = matches.find((node) => node.type === TextInput);
  if (!input) {
    throw new Error(`Input ${testID} not found`);
  }
  return input;
}

function buttonInstance(
  tree: renderer.ReactTestRenderer,
  label: string,
): renderer.ReactTestInstance {
  const owner = tree.root
    .findAllByProps({ accessibilityRole: 'button' })
    .find((node) => node.findAllByProps({ children: label }).length > 0);
  if (!owner) {
    throw new Error(`Button ${label} not found`);
  }
  return owner;
}

beforeEach(() => {
  mockSaveProfileEdits.mockReset();
  mockSaveProfileEdits.mockResolvedValue(undefined);
});

describe('EditProfileModal', () => {
  it('adds theme spacing between fields and action buttons', () => {
    const theme = getTheme('light');
    const styles = createStyles(theme);

    expect(StyleSheet.flatten(styles.fieldsGroup).gap).toBe(theme.spacing.lg);
    expect(StyleSheet.flatten(styles.actionsRow).marginTop).toBe(
      theme.spacing.sm,
    );
  });

  it('prefills name and phone fields from the current profile', async () => {
    const tree = await renderModal();

    expect(inputByTestId(tree, 'edit-input-name').props.value).toBe(
      'Test Member',
    );
    expect(inputByTestId(tree, 'edit-input-phone').props.value).toBe(
      '1234567890',
    );
  });

  it('keeps name and phone editable without an email field', async () => {
    const tree = await renderModal();

    expect(
      tree.root.findAllByProps({ testID: 'edit-input-email' }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({ testID: 'edit-email-lock' }),
    ).toHaveLength(0);
    expect(inputByTestId(tree, 'edit-input-name').props.editable).toBe(true);
    expect(inputByTestId(tree, 'edit-input-phone').props.editable).toBe(true);
  });

  it('saves edited values for every field and reports success once', async () => {
    const onSaved = jest.fn();
    const tree = await renderModal({ onSaved });

    await act(async () => {
      inputByTestId(tree, 'edit-input-name').props.onChangeText!(
        'Test M' as never,
      );
      inputByTestId(tree, 'edit-input-phone').props.onChangeText!(
        '+919876543210' as never,
      );
    });
    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    expect(mockSaveProfileEdits).toHaveBeenCalledWith({
      uid: 'uid-1',
      fullName: 'Test M',
      phoneNumber: '9876543210',
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('blocks saving an empty name without calling the API', async () => {
    const tree = await renderModal();

    await act(async () => {
      inputByTestId(tree, 'edit-input-name').props.onChangeText!('  ' as never);
    });
    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    expect(
      tree.root.findAllByProps({
        children: strings.profile.editValidation.nameRequired,
      }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('rejects non letter characters in the name', async () => {
    const tree = await renderModal();

    await act(async () => {
      inputByTestId(tree, 'edit-input-name').props.onChangeText!(
        'Test123' as never,
      );
    });
    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    expect(
      tree.root.findAllByProps({
        children: strings.profile.editValidation.nameInvalid,
      }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('asks to remove extra spaces instead of blaming letters', async () => {
    const tree = await renderModal();

    await act(async () => {
      inputByTestId(tree, 'edit-input-name').props.onChangeText!(
        'Test  Member' as never,
      );
    });
    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    expect(
      tree.root.findAllByProps({
        children: strings.profile.editValidation.nameSpacing,
      }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('rejects a name that exceeds the maximum length', async () => {
    const tree = await renderModal();

    await act(async () => {
      inputByTestId(tree, 'edit-input-name').props.onChangeText!(
        'A'.repeat(NAME_MAX_LENGTH + 1) as never,
      );
    });
    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    expect(
      tree.root.findAllByProps({
        children: `Name must be ${NAME_MAX_LENGTH} characters or fewer`,
      }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('rejects an empty phone number', async () => {
    const tree = await renderModal();

    await act(async () => {
      inputByTestId(tree, 'edit-input-phone').props.onChangeText!('' as never);
    });
    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    expect(
      tree.root.findAllByProps({
        children: strings.profile.editValidation.phoneRequired,
      }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows a red "no changes" notice without saving when nothing changed', async () => {
    const tree = await renderModal();

    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    const notices = tree.root.findAllByProps({
      children: strings.profile.editNoChanges,
    });
    expect(notices.length).toBeGreaterThanOrEqual(1);
    const style = StyleSheet.flatten(notices[0]!.props.style);
    expect(style.color).toBe(getTheme('light').colors.error);
  });

  it.each([
    ['3234567890', 'first digit not 6-9'],
    ['98765432', 'too short'],
    ['98765432109', 'too long'],
    ['+915876543210', 'first digit not 6-9'],
    ['+929876543210', 'wrong country code'],
    ['98765O4321', 'letter inside'],
  ])('rejects invalid mobile %p (%s)', async (number) => {
    const tree = await renderModal();

    await act(async () => {
      inputByTestId(tree, 'edit-input-phone').props.onChangeText!(
        number as never,
      );
    });
    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    expect(
      tree.root.findAllByProps({
        children: strings.profile.editValidation.phoneInvalid,
      }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows each field error beneath its own input at the same time', async () => {
    const tree = await renderModal();

    await act(async () => {
      inputByTestId(tree, 'edit-input-name').props.onChangeText!('' as never);
      inputByTestId(tree, 'edit-input-phone').props.onChangeText!('' as never);
    });
    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    expect(
      tree.root.findAllByProps({
        children: strings.profile.editValidation.nameRequired,
      }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({
        children: strings.profile.editValidation.phoneRequired,
      }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('clears only the edited field error while the other stays', async () => {
    const tree = await renderModal();

    await act(async () => {
      inputByTestId(tree, 'edit-input-name').props.onChangeText!('' as never);
      inputByTestId(tree, 'edit-input-phone').props.onChangeText!('' as never);
    });
    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    await act(async () => {
      inputByTestId(tree, 'edit-input-name').props.onChangeText!(
        'Test Member' as never,
      );
    });

    expect(
      tree.root.findAllByProps({
        children: strings.profile.editValidation.nameRequired,
      }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({
        children: strings.profile.editValidation.phoneRequired,
      }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows the save-failed copy when the API rejects', async () => {
    mockSaveProfileEdits.mockRejectedValue(new Error('network'));
    const tree = await renderModal();

    await act(async () => {
      inputByTestId(tree, 'edit-input-phone').props.onChangeText!(
        '+919876543210' as never,
      );
    });
    await act(async () => {
      buttonInstance(tree, strings.profile.editSave).props.onPress();
    });

    expect(
      tree.root.findAllByProps({ children: strings.profile.editSaveError })
        .length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('ignores taps on the dimmed backdrop so only Cancel closes', async () => {
    const onClose = jest.fn();
    const tree = await renderModal({ onClose });

    const overlay = tree.root.findByProps({ testID: 'edit-overlay' });
    expect(overlay.props.onPress).toBeUndefined();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes through cancel without touching the API', async () => {
    const onClose = jest.fn();
    const tree = await renderModal({ onClose });

    await act(async () => {
      buttonInstance(tree, strings.profile.editCancel).props.onPress();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
  });

  describe('keyboard navigation', () => {
    it('uses "next" on the name field and "done" on the phone field', async () => {
      const tree = await renderModal();

      expect(inputByTestId(tree, 'edit-input-name').props.returnKeyType).toBe(
        'next',
      );
      expect(inputByTestId(tree, 'edit-input-phone').props.returnKeyType).toBe(
        'done',
      );
    });

    it('selects name and phone text on focus for quick replacement', async () => {
      const tree = await renderModal();

      expect(
        inputByTestId(tree, 'edit-input-name').props.selectTextOnFocus,
      ).toBe(true);
      expect(
        inputByTestId(tree, 'edit-input-phone').props.selectTextOnFocus,
      ).toBe(true);
    });

    it('saves the profile when Enter is pressed on the phone field', async () => {
      const onSaved = jest.fn();
      const tree = await renderModal({ onSaved });
      mockSaveProfileEdits.mockResolvedValue(undefined as never);

      await act(async () => {
        inputByTestId(tree, 'edit-input-name').props.onChangeText!(
          'Test M' as never,
        );
        inputByTestId(tree, 'edit-input-phone').props.onChangeText!(
          '+919876543210' as never,
        );
      });
      await act(async () => {
        inputByTestId(tree, 'edit-input-phone').props.onSubmitEditing();
      });

      expect(mockSaveProfileEdits).toHaveBeenCalledTimes(1);
      expect(onSaved).toHaveBeenCalledTimes(1);
    });
  });
});
