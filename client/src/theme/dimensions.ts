export const dimensions = {
  headerHeight: 90,
  avatarSize: 44,
  categoryHeight: 50,
  categoryPaddingX: 22,
  contentPaddingX: 24,
  menuCardMaxWidth: 900,
  mobileMaxWidth: 900,
  compactBreakpoint: 900,
  desktopBreakpoint: 768,
  pagePaddingX: 65,
  profileCircleSize: 96,
  ticketHeaderHeight: 110,
  ticketAvatarSize: 56,
  ticketTabHeight: 56,
  dropdownListMaxHeight: 240,
  modalSheetMaxWidth: 420,
  modalDialogMaxWidth: 520,
  modalConfirmMaxWidth: 420,
  categoryIconMinPerRow: 4,
  categoryIconMaxPerRow: 6,
} as const;

export type DimensionToken = keyof typeof dimensions;
