import { act } from 'react';
import { ActivityIndicator } from 'react-native';
import renderer from 'react-test-renderer';

jest.mock('../../../../components/AppModal/AppModal', () => ({
  AppModal: ({
    children,
    visible,
    ...props
  }: {
    children: React.ReactNode;
    visible: boolean;
    onClose: () => void;
    closeOnOutsidePress: boolean;
  }) => {
    const { View: MockView } = jest.requireActual('react-native');
    return visible ? (
      <MockView testID="profile-delete-modal" {...props}>
        {children}
      </MockView>
    ) : null;
  },
}));

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { ProfileDeleteDialogs } from './ProfileDeleteDialogs';

interface RenderOptions {
  deleteModalVisible?: boolean;
  deleteLoading?: boolean;
  deleteError?: string | null;
  deleteBlocked?: boolean;
  onConfirmFirstStep?: () => void;
  onReset?: () => void;
}

async function renderDialogs(
  options: RenderOptions = {},
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <ProfileDeleteDialogs
          deleteModalVisible={options.deleteModalVisible ?? false}
          deleteLoading={options.deleteLoading ?? false}
          deleteError={options.deleteError ?? null}
          deleteBlocked={options.deleteBlocked ?? false}
          onConfirmFirstStep={options.onConfirmFirstStep ?? jest.fn()}
          onReset={options.onReset ?? jest.fn()}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

function visibleDialogs(
  tree: renderer.ReactTestRenderer,
): renderer.ReactTestInstance[] {
  return tree.root.findAll(
    (node) =>
      typeof node.type === 'string' && node.props.testID === 'confirm-dialog',
  );
}

function actionByTestId(
  tree: renderer.ReactTestRenderer,
  testID: string,
): renderer.ReactTestInstance {
  const matches = tree.root.findAll(
    (node) =>
      node.props.testID === testID && typeof node.props.onPress === 'function',
  );
  if (matches.length !== 1) {
    throw new Error(`Expected one action ${testID}, found ${matches.length}`);
  }
  return matches[0]!;
}

async function press(
  tree: renderer.ReactTestRenderer,
  testID: string,
): Promise<void> {
  await act(async () => {
    actionByTestId(tree, testID).props.onPress();
    await Promise.resolve();
  });
}

function actionsByTestId(
  tree: renderer.ReactTestRenderer,
  testID: string,
): renderer.ReactTestInstance[] {
  return tree.root.findAll(
    (node) =>
      node.props.testID === testID && typeof node.props.onPress === 'function',
  );
}

describe('ProfileDeleteDialogs', () => {
  it('renders nothing while neither confirmation is open', async () => {
    const tree = await renderDialogs();

    expect(visibleDialogs(tree)).toHaveLength(0);
    expect(actionsByTestId(tree, 'confirm-dialog-confirm')).toHaveLength(0);
    expect(actionsByTestId(tree, 'confirm-dialog-ok')).toHaveLength(0);
  });

  it('opens the first confirmation with its copy and actions', async () => {
    const onConfirmFirstStep = jest.fn();
    const onReset = jest.fn();
    const tree = await renderDialogs({
      deleteModalVisible: true,
      onConfirmFirstStep,
      onReset,
    });

    expect(visibleDialogs(tree)).toHaveLength(1);
    expect(
      tree.root.findAllByProps({ children: strings.profile.deleteConfirmTitle })
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({ children: strings.profile.deleteConfirmBody })
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteConfirmAction,
      }).length,
    ).toBeGreaterThanOrEqual(1);

    await press(tree, 'confirm-dialog-confirm');
    expect(onConfirmFirstStep).toHaveBeenCalledTimes(1);
    expect(onReset).not.toHaveBeenCalled();

    await press(tree, 'confirm-dialog-cancel');
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onConfirmFirstStep).toHaveBeenCalledTimes(1);
  });

  it('uses the confirmation action to start deletion', async () => {
    const onConfirmFirstStep = jest.fn();
    const tree = await renderDialogs({
      deleteModalVisible: true,
      onConfirmFirstStep,
    });

    await press(tree, 'confirm-dialog-confirm');

    expect(onConfirmFirstStep).toHaveBeenCalledTimes(1);
  });

  it('runs deletion from the single confirmation', async () => {
    const onConfirmFirstStep = jest.fn();
    const onReset = jest.fn();
    const tree = await renderDialogs({
      deleteModalVisible: true,
      onConfirmFirstStep,
      onReset,
    });

    expect(visibleDialogs(tree)).toHaveLength(1);
    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteConfirmTitle,
      }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteConfirmBody,
      }).length,
    ).toBeGreaterThanOrEqual(1);

    await press(tree, 'confirm-dialog-confirm');
    expect(onConfirmFirstStep).toHaveBeenCalledTimes(1);

    await press(tree, 'confirm-dialog-cancel');
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('shows the generic failure with an OK that closes the dialog', async () => {
    const onReset = jest.fn();
    const tree = await renderDialogs({
      deleteModalVisible: true,
      deleteError: strings.profile.deleteError,
      deleteBlocked: false,
      onReset,
    });

    expect(
      tree.root.findAllByProps({ children: strings.profile.deleteErrorTitle })
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({ children: strings.profile.deleteError })
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(actionsByTestId(tree, 'confirm-dialog-confirm')).toHaveLength(0);
    expect(actionsByTestId(tree, 'confirm-dialog-cancel')).toHaveLength(0);

    await press(tree, 'confirm-dialog-ok');
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('blames ongoing orders instead of a generic failure when blocked', async () => {
    const tree = await renderDialogs({
      deleteModalVisible: true,
      deleteError: strings.profile.deleteOngoingOrders,
      deleteBlocked: true,
    });

    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteOngoingOrdersTitle,
      }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({ children: strings.profile.deleteErrorTitle }),
    ).toHaveLength(0);
  });

  it('spins and blocks confirm while the deletion is in flight', async () => {
    const onConfirmFirstStep = jest.fn();
    const onReset = jest.fn();
    const tree = await renderDialogs({
      deleteModalVisible: true,
      deleteLoading: true,
      onConfirmFirstStep,
      onReset,
    });

    expect(
      visibleDialogs(tree)[0]!.findAllByType(ActivityIndicator).length,
    ).toBeGreaterThanOrEqual(1);
    expect(actionByTestId(tree, 'confirm-dialog-confirm').props.disabled).toBe(
      true,
    );
    expect(actionByTestId(tree, 'confirm-dialog-cancel').props.disabled).toBe(
      true,
    );
    expect(
      tree.root.findByProps({
        children: strings.profile.deleteProcessingTitle,
      }),
    ).toBeTruthy();
    expect(
      tree.root.findByProps({
        children: strings.profile.deleteProcessingMessage,
      }),
    ).toBeTruthy();

    const modal = tree.root.findByProps({ testID: 'profile-delete-modal' });
    expect(modal.props.closeOnOutsidePress).toBe(false);
    await act(async () => modal.props.onClose());
    expect(onReset).not.toHaveBeenCalled();
  });

  it('renders one confirmation action for deletion', async () => {
    const onConfirmFirstStep = jest.fn();
    const tree = await renderDialogs({
      deleteModalVisible: true,
      onConfirmFirstStep,
    });

    const confirms = actionsByTestId(tree, 'confirm-dialog-confirm');
    expect(confirms).toHaveLength(1);
    await act(async () => {
      confirms[0]!.props.onPress();
    });
    expect(onConfirmFirstStep).toHaveBeenCalledTimes(1);
  });
});
