export const dimensions = {
  headerHeight: 90,
  avatarSize: 44,
  categoryHeight: 50,
  categoryPaddingX: 22,
  contentPaddingX: 24,
  menuCardMaxWidth: 900,
  mobileMaxWidth: 900,
} as const;

export type DimensionToken = keyof typeof dimensions;
