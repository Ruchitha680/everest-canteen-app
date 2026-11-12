import { act } from 'react';
import renderer from 'react-test-renderer';
import { Feather } from '@expo/vector-icons';

import { ThemeProvider } from '../../theme/ThemeProvider';
import { dimensions } from '../../theme/dimensions';
import { getTheme } from '../../theme/theme';
import { spacing } from '../../theme/spacing';
import { ScreenBackHeader } from './ScreenBackHeader';

async function renderHeader(
  overrides: Partial<{
    title: string;
    backAccessibilityLabel: string;
    topInset: number;
    onBack: () => void;
    testIDPrefix: string;
    variant: 'default' | 'profile';
  }> = {},
): Promise<{
  tree: renderer.ReactTestRenderer;
  onBack: jest.Mock;
}> {
  const onBack = jest.fn();

  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme="light">
        <ScreenBackHeader
          title="Profile"
          backAccessibilityLabel="Go back"
          topInset={0}
          onBack={onBack}
          testIDPrefix="profile"
          {...overrides}
        />
      </ThemeProvider>,
    );
  });

  return { tree, onBack };
}

function flatStyle(
  instance: renderer.ReactTestInstance,
): Record<string, unknown> {
  const style = instance.props.style as
    Record<string, unknown> | Array<Record<string, unknown>> | undefined;

  if (Array.isArray(style)) {
    return Object.assign({}, ...style.filter(Boolean));
  }

  return Object.assign({}, style ?? {});
}

describe('ScreenBackHeader', () => {
  it('renders the given title', async () => {
    const { tree } = await renderHeader({ title: 'Checkout' });

    expect(
      tree.root.findAllByProps({ children: 'Checkout' }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('exposes the back control as a labelled button', async () => {
    const { tree } = await renderHeader({
      backAccessibilityLabel: 'Go back',
    });

    const back = tree.root.findByProps({ testID: 'profile-back' });
    expect(String(back.type)).toContain('Pressable');
    expect(back.props.accessibilityRole).toBe('button');
    expect(back.props.accessibilityLabel).toBe('Go back');
  });

  it('calls onBack exactly once per press', async () => {
    const { tree, onBack } = await renderHeader();

    const back = tree.root.findByProps({ testID: 'profile-back' });
    await act(async () => {
      back.props.onPress();
    });

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('emits the four prefixed testIDs', async () => {
    const { tree } = await renderHeader({ testIDPrefix: 'checkout' });

    expect(tree.root.findByProps({ testID: 'checkout-header' })).toBeTruthy();
    expect(
      tree.root.findByProps({ testID: 'checkout-header-group' }),
    ).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'checkout-back' })).toBeTruthy();
    expect(
      tree.root.findByProps({ testID: 'checkout-back-circle' }),
    ).toBeTruthy();
  });

  it('groups the back circle and the title inside the header group', async () => {
    const { tree } = await renderHeader();

    const group = tree.root.findByProps({
      testID: 'profile-header-group',
    });
    expect(
      group.findAllByProps({ testID: 'profile-back-circle' }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      group.findAllByProps({ children: 'Profile' }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('gives the back control a 36x36 circle and a 12 hit slop', async () => {
    const { tree } = await renderHeader();

    const back = tree.root.findByProps({ testID: 'profile-back' });
    expect(back.props.hitSlop).toBe(12);

    const circle = tree.root.findByProps({ testID: 'profile-back-circle' });
    const style = flatStyle(circle);
    expect(style.width).toBe(36);
    expect(style.height).toBe(36);
    expect(style.borderRadius).toBe(18);
  });

  it('uses the shared back circle treatment across header variants', async () => {
    const theme = getTheme('light');
    const { tree: defaultTree } = await renderHeader();
    const { tree: profileTree } = await renderHeader({ variant: 'profile' });

    const defaultCircle = flatStyle(
      defaultTree.root.findByProps({ testID: 'profile-back-circle' }),
    );
    const profileCircle = flatStyle(
      profileTree.root.findByProps({ testID: 'profile-back-circle' }),
    );

    expect(profileCircle.backgroundColor).toBe(theme.colors.actionBg);
    expect(profileCircle.borderColor).toBe(theme.colors.border);
    expect(profileCircle.width).toBe(defaultCircle.width);
    expect(profileCircle.height).toBe(defaultCircle.height);
    expect(profileCircle.borderRadius).toBe(defaultCircle.borderRadius);

    const inner = flatStyle(
      profileTree.root.findByProps({ testID: 'profile-header-inner' }),
    );
    expect(inner.maxWidth).toBe(dimensions.menuCardMaxWidth);
  });

  it('renders a 20pt chevron-left inside the back circle', async () => {
    const { tree } = await renderHeader();

    const circle = tree.root.findByProps({ testID: 'profile-back-circle' });
    const icon = circle.findByType(Feather);
    expect(icon.props.name).toBe('chevron-left');
    expect(icon.props.size).toBe(20);
  });

  it('spans the screen while padding its content to the body column', async () => {
    const { tree } = await renderHeader();

    const bar = flatStyle(tree.root.findByProps({ testID: 'profile-header' }));
    expect(bar.width).toBe('100%');
    expect(bar.maxWidth).toBeUndefined();
    expect(bar.alignSelf).toBeUndefined();

    const inner = flatStyle(
      tree.root.findByProps({ testID: 'profile-header-inner' }),
    );
    expect(inner.maxWidth).toBe(dimensions.menuCardMaxWidth);
    expect(inner.alignSelf).toBe('center');
    expect(inner.width).toBe('100%');
    expect(inner.paddingHorizontal).toBe(spacing.xl);
  });
});
