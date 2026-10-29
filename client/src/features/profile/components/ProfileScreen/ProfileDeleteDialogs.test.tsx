import { act } from 'react';
import { ActivityIndicator } from 'react-native';
import renderer from 'react-test-renderer';

jest.mock('../../../../components/AppModal/AppModal', () => ({
  AppModal: ({
    children,
    visible,
  }: {
    children: React.ReactNode;
    visible: boolean;
  }) => (visible ? <>{children}</> : null),
}));

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { ProfileDeleteDialogs } from './ProfileDeleteDialogs';

interface RenderOptions {
  deleteModalVisible?: boolean;
  deleteFinalVisible?: boolean;
  deleteLoading?: boolean;
  deleteError?: string | null;
  deleteBlocked?: boolean;
  onConfirmFirstStep?: () => void;
  onConfirmFinalStep?: () => Promise<void>;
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
          deleteFinalVisible={options.deleteFinalVisible ?? false}
          deleteLoading={options.deleteLoading ?? false}
          deleteError={options.deleteError ?? null}
          deleteBlocked={options.deleteBlocked ?? false}
          onConfirmFirstStep={options.onConfirmFirstStep ?? jest.fn()}
          onConfirmFinalStep={options.onConfirmFinalStep ?? jest.fn()}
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

  it('opens the final confirmation only after the first step', async () => {
    const onConfirmFirstStep = jest.fn();
    const tree = await renderDialogs({
      deleteModalVisible: true,
      onConfirmFirstStep,
    });

    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteFinalConfirmTitle,
      }),
    ).toHaveLength(0);

    await press(tree, 'confirm-dialog-confirm');

    expect(onConfirmFirstStep).toHaveBeenCalledTimes(1);
  });

  it('runs the final step from the second confirmation', async () => {
    const onConfirmFinalStep = jest.fn().mockResolvedValue(undefined);
    const onReset = jest.fn();
    const tree = await renderDialogs({
      deleteFinalVisible: true,
      onConfirmFinalStep,
      onReset,
    });

    expect(visibleDialogs(tree)).toHaveLength(1);
    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteFinalConfirmTitle,
      }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteFinalConfirmBody,
      }).length,
    ).toBeGreaterThanOrEqual(1);

    await press(tree, 'confirm-dialog-confirm');
    expect(onConfirmFinalStep).toHaveBeenCalledTimes(1);

    await press(tree, 'confirm-dialog-cancel');
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('shows the generic failure with an OK that closes the dialog', async () => {
    const onReset = jest.fn();
    const tree = await renderDialogs({
      deleteFinalVisible: true,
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
      deleteFinalVisible: true,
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
    const onConfirmFinalStep = jest.fn().mockResolvedValue(undefined);
    const tree = await renderDialogs({
      deleteFinalVisible: true,
      deleteLoading: true,
      onConfirmFinalStep,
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
  });

  it('routes each confirmation to its own step', async () => {
    const onConfirmFirstStep = jest.fn();
    const onConfirmFinalStep = jest.fn().mockResolvedValue(undefined);
    const tree = await renderDialogs({
      deleteModalVisible: true,
      deleteFinalVisible: true,
      onConfirmFirstStep,
      onConfirmFinalStep,
    });

    const confirms = actionsByTestId(tree, 'confirm-dialog-confirm');
    expect(confirms).toHaveLength(2);

    await act(async () => {
      confirms[0]!.props.onPress();
    });
    expect(onConfirmFirstStep).toHaveBeenCalledTimes(1);
    expect(onConfirmFinalStep).not.toHaveBeenCalled();

    await act(async () => {
      confirms[1]!.props.onPress();
      await Promise.resolve();
    });
    expect(onConfirmFinalStep).toHaveBeenCalledTimes(1);
    expect(onConfirmFirstStep).toHaveBeenCalledTimes(1);
  });
});
