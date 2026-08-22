import { act } from 'react';
import { useColorScheme } from 'react-native';
import renderer from 'react-test-renderer';
import { colors } from '../theme/colors';
import { useThemeColors } from './useThemeColors';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const mock = Object.defineProperties(
    {},
    Object.getOwnPropertyDescriptors(actual),
  );
  Object.defineProperty(mock, 'useColorScheme', {
    configurable: true,
    writable: true,
    value: jest.fn(),
  });
  return mock;
});

type TestScheme = 'light' | 'dark' | null;

const mockUseColorScheme = jest.mocked(useColorScheme);

let latestPalette: ReturnType<typeof useThemeColors>;

function PaletteProbe(): null {
  latestPalette = useThemeColors();
  return null;
}

async function renderProbe(scheme: TestScheme): Promise<void> {
  mockUseColorScheme.mockReturnValue(
    scheme as Parameters<typeof mockUseColorScheme.mockReturnValue>[0],
  );
  await act(async () => {
    renderer.create(<PaletteProbe />);
  });
}

describe('useThemeColors', () => {
  beforeEach(() => {
    mockUseColorScheme.mockReset();
  });

  it('returns the light palette when the OS scheme is light', async () => {
    await renderProbe('light');

    expect(latestPalette).toEqual(colors.light);
  });

  it('returns the dark palette when the OS scheme is dark', async () => {
    await renderProbe('dark');

    expect(latestPalette).toEqual(colors.dark);
  });

  it('falls back to the light palette when no scheme is reported', async () => {
    await renderProbe(null);

    expect(latestPalette).toEqual(colors.light);
  });
});
