import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

const mockSaveProfileEdits = jest.fn();

jest.mock('../services/profileService', () => ({
  saveProfileEdits: (...args: unknown[]) =>
    mockSaveProfileEdits(...(args as [unknown])),
}));

import strings from '../../../constants/strings.json';
import type { ProfileView } from '../types';
import { useEditProfileForm } from './useEditProfileForm';

const errors = strings.profile.editValidation;

const PROFILE: ProfileView = {
  role: 'user',
  uid: 'uid-1',
  initial: 'D',
  displayName: 'Divya Swarupa',
  email: 'divya@everest.engineering',
  phoneNumber: '+919876543210',
};

type Form = ReturnType<typeof useEditProfileForm>;

let form!: Form;

interface ProbeProps {
  visible: boolean;
  profile: ProfileView;
  onSaved: () => void;
}

function Probe({ visible, profile, onSaved }: ProbeProps) {
  form = useEditProfileForm({ visible, profile, onSaved });
  return (
    <>
      <Text testID="name">{form.fullName}</Text>
      <Text testID="phone">{form.phoneNumber}</Text>
      <Text testID="info">{form.infoMessage ?? ''}</Text>
      <Text testID="errors">{`${form.fieldErrors.fullName ?? ''}#${
        form.fieldErrors.phoneNumber ?? ''
      }`}</Text>
      <Text testID="save-failed">{form.saveFailed ? 'yes' : 'no'}</Text>
      <Text testID="saving">{form.saving ? 'yes' : 'no'}</Text>
      <Text testID="save" onPress={() => void form.save()}>
        save
      </Text>
    </>
  );
}

async function renderForm(
  overrides: Partial<ProbeProps> = {},
): Promise<{ tree: renderer.ReactTestRenderer; onSaved: jest.Mock }> {
  const props: ProbeProps = {
    visible: true,
    profile: PROFILE,
    onSaved: jest.fn(),
    ...overrides,
  };
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Probe {...props} />);
  });
  return { tree, onSaved: props.onSaved as jest.Mock };
}

async function updateForm(
  tree: renderer.ReactTestRenderer,
  overrides: Partial<ProbeProps>,
): Promise<void> {
  const props: ProbeProps = {
    visible: true,
    profile: PROFILE,
    onSaved: jest.fn(),
    ...overrides,
  };
  await act(async () => {
    tree.update(<Probe {...props} />);
  });
}

function textOf(tree: renderer.ReactTestRenderer, testID: string): string {
  return String(tree.root.findByProps({ testID }).props.children);
}

async function type(
  tree: renderer.ReactTestRenderer,
  field: 'name' | 'phone',
  value: string,
): Promise<void> {
  await act(async () => {
    if (field === 'name') {
      form.updateName(value);
    } else {
      form.updatePhone(value);
    }
  });
}

async function save(tree: renderer.ReactTestRenderer): Promise<void> {
  await act(async () => {
    tree.root.findByProps({ testID: 'save' }).props.onPress();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  mockSaveProfileEdits.mockReset();
  mockSaveProfileEdits.mockResolvedValue(undefined);
});

describe('useEditProfileForm', () => {
  it('starts empty while the modal is closed and prefills once it opens', async () => {
    const { tree } = await renderForm({ visible: false });

    expect(textOf(tree, 'name')).toBe('');
    expect(textOf(tree, 'phone')).toBe('');

    await updateForm(tree, { visible: true });

    expect(textOf(tree, 'name')).toBe('Divya Swarupa');
    expect(textOf(tree, 'phone')).toBe('9876543210');
  });

  it('discards unsaved edits when the modal is reopened', async () => {
    const { tree } = await renderForm();

    await type(tree, 'name', 'Divya S');
    await updateForm(tree, { visible: false });
    await updateForm(tree, { visible: true });

    expect(textOf(tree, 'name')).toBe('Divya Swarupa');
    expect(textOf(tree, 'info')).toBe('');
  });

  it('reports no changes and skips the API when nothing was edited', async () => {
    const { tree, onSaved } = await renderForm();

    await save(tree);

    expect(textOf(tree, 'info')).toBe(strings.profile.editNoChanges);
    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('clears the no-changes notice as soon as a field is edited', async () => {
    const { tree } = await renderForm();

    await save(tree);
    await type(tree, 'name', 'Divya Swarupa');

    expect(textOf(tree, 'info')).toBe('');
  });

  it('collects both field errors without calling the API', async () => {
    const { tree, onSaved } = await renderForm();

    await type(tree, 'name', '');
    await type(tree, 'phone', '123');
    await save(tree);

    expect(textOf(tree, 'errors')).toContain(errors.nameRequired);
    expect(textOf(tree, 'errors')).toContain(errors.phoneInvalid);
    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(textOf(tree, 'save-failed')).toBe('no');
  });

  it('clears only the error of the field being edited', async () => {
    const { tree } = await renderForm();

    await type(tree, 'name', '');
    await type(tree, 'phone', '');
    await save(tree);

    await type(tree, 'name', 'Divya Swarupa');

    expect(textOf(tree, 'errors')).not.toContain(errors.nameRequired);
    expect(textOf(tree, 'errors')).toContain(errors.phoneRequired);
  });

  it('normalizes the phone number as it is typed', async () => {
    const { tree } = await renderForm();

    await type(tree, 'phone', '+91 98765-43210');

    expect(textOf(tree, 'phone')).toBe('9876543210');
  });

  it('saves the edited values and reports success once', async () => {
    const { tree, onSaved } = await renderForm();

    await type(tree, 'name', 'Divya S');
    await type(tree, 'phone', '+919876543210');
    await save(tree);

    expect(mockSaveProfileEdits).toHaveBeenCalledWith({
      uid: 'uid-1',
      fullName: 'Divya S',
      phoneNumber: '9876543210',
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(textOf(tree, 'save-failed')).toBe('no');
  });

  it('reports saving while the request is in flight', async () => {
    let finishSave!: () => void;
    mockSaveProfileEdits.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    const { tree, onSaved } = await renderForm();

    await type(tree, 'name', 'Divya S');
    await act(async () => {
      tree.root.findByProps({ testID: 'save' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(textOf(tree, 'saving')).toBe('yes');
    expect(onSaved).not.toHaveBeenCalled();

    await act(async () => {
      finishSave();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(textOf(tree, 'saving')).toBe('no');
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('flags a failed save without reporting success', async () => {
    mockSaveProfileEdits.mockRejectedValueOnce(new Error('network'));
    const { tree, onSaved } = await renderForm();

    await type(tree, 'name', 'Divya S');
    await save(tree);

    expect(textOf(tree, 'save-failed')).toBe('yes');
    expect(onSaved).not.toHaveBeenCalled();
    expect(textOf(tree, 'saving')).toBe('no');
  });

  it('fails locally when the profile has no uid instead of calling the API', async () => {
    const { tree, onSaved } = await renderForm({
      profile: { ...PROFILE, uid: null },
    });

    await type(tree, 'name', 'Divya S');
    await save(tree);

    expect(textOf(tree, 'save-failed')).toBe('yes');
    expect(mockSaveProfileEdits).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('replaces both errors with a single failure when the save is rejected', async () => {
    mockSaveProfileEdits.mockRejectedValueOnce(new Error('network'));
    const { tree } = await renderForm();

    await type(tree, 'name', '');
    await save(tree);
    expect(textOf(tree, 'errors')).toContain(errors.nameRequired);

    await type(tree, 'name', 'Divya S');
    await save(tree);

    expect(textOf(tree, 'errors')).toBe('#');
    expect(textOf(tree, 'save-failed')).toBe('yes');
  });
});
