import { act } from 'react';
import { Platform, Text } from 'react-native';
import renderer from 'react-test-renderer';

const mockSetEnabled = jest.fn().mockResolvedValue(undefined);
let mockEnabled = false;

jest.mock('./useNotificationPreference', () => ({
  useNotificationPreference: () => ({
    enabled: mockEnabled,
    setEnabled: (value: boolean) => {
      mockSetEnabled(value);
      return Promise.resolve();
    },
  }),
}));

const mockReadNotificationsEnabled = jest.fn().mockResolvedValue(false);

jest.mock('../services/notificationPreference', () => ({
  readNotificationsEnabled: () => mockReadNotificationsEnabled(),
}));

import { useNotificationToggle } from './useNotificationToggle';

const getIdToken = jest.fn().mockResolvedValue('token-1');

type NotificationToggle = ReturnType<typeof useNotificationToggle>;

let toggleResult!: NotificationToggle;

function Probe() {
  toggleResult = useNotificationToggle(getIdToken);
  return <Text testID="popup">{toggleResult.popup ?? 'none'}</Text>;
}

async function renderProbe(): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  return tree;
}

async function toggle(value: boolean): Promise<void> {
  await act(async () => {
    await toggleResult.toggle(value);
  });
}

async function dismiss(): Promise<void> {
  await act(async () => {
    toggleResult.dismissPopup();
  });
}

function popupOf(tree: renderer.ReactTestRenderer): string {
  return String(tree.root.findByProps({ testID: 'popup' }).props.children);
}

beforeEach(() => {
  mockSetEnabled.mockReset().mockResolvedValue(undefined);
  mockReadNotificationsEnabled.mockReset().mockResolvedValue(false);
  mockEnabled = false;
});

describe('useNotificationToggle on native', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    (Platform as { OS: string }).OS = 'ios';
  });

  afterAll(() => {
    (Platform as { OS: string }).OS = originalOS;
  });

  it('exposes the stored preference', async () => {
    mockEnabled = true;
    const tree = await renderProbe();

    expect(toggleResult.enabled).toBe(true);
    expect(popupOf(tree)).toBe('none');
  });

  it('persists the change straight away without any popup', async () => {
    const tree = await renderProbe();

    await toggle(true);

    expect(mockSetEnabled).toHaveBeenCalledWith(true);
    expect(mockReadNotificationsEnabled).not.toHaveBeenCalled();
    expect(popupOf(tree)).toBe('none');
  });

  it('persists a turn-off without any popup', async () => {
    mockEnabled = true;
    const tree = await renderProbe();

    await toggle(false);

    expect(mockSetEnabled).toHaveBeenCalledWith(false);
    expect(popupOf(tree)).toBe('none');
  });
});

describe('useNotificationToggle on web', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    (Platform as { OS: string }).OS = 'web';
    mockReadNotificationsEnabled.mockResolvedValue(false);
  });

  afterAll(() => {
    (Platform as { OS: string }).OS = originalOS;
  });

  it('asks the user to allow notifications instead of enabling while blocked', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(false);
    const tree = await renderProbe();

    await toggle(true);

    expect(popupOf(tree)).toBe('enable');
    expect(mockSetEnabled).not.toHaveBeenCalled();
  });

  it('asks the user to block notifications instead of disabling while allowed', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(true);
    const tree = await renderProbe();

    await toggle(false);

    expect(popupOf(tree)).toBe('disable');
    expect(mockSetEnabled).not.toHaveBeenCalled();
  });

  it('persists when the browser already agrees with the new value', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(true);
    const tree = await renderProbe();

    await toggle(true);

    expect(mockSetEnabled).toHaveBeenCalledWith(true);
    expect(popupOf(tree)).toBe('none');
  });

  it('treats an unreadable browser permission as blocked', async () => {
    mockReadNotificationsEnabled.mockRejectedValue(new Error('no access'));
    const tree = await renderProbe();

    await toggle(true);

    expect(popupOf(tree)).toBe('enable');
    expect(mockSetEnabled).not.toHaveBeenCalled();
  });

  it('closes the popup through dismissPopup', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(false);
    const tree = await renderProbe();

    await toggle(true);
    expect(popupOf(tree)).toBe('enable');

    await dismiss();

    expect(popupOf(tree)).toBe('none');
    expect(mockSetEnabled).not.toHaveBeenCalled();
  });
});
