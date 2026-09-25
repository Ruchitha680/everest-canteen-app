export const dimensions = {
  headerHeight: 90,
  avatarSize: 44,
  categoryHeight: 50,
  categoryPaddingX: 22,
  contentPaddingX: 24,
  menuCardMaxWidth: 900,
  mobileMaxWidth: 900,
  /** Width at or below which the app switches to the "compact" layout. */
  compactBreakpoint: 900,
  /** Width at or above which forms widen into a desktop column. */
  desktopBreakpoint: 768,
  pagePaddingX: 65,
  profileCircleSize: 96,
  ticketHeaderHeight: 110,
  ticketAvatarSize: 56,
  ticketTabHeight: 56,
  dropdownListMaxHeight: 240,
  /** Max width of a modal when presented as a bottom sheet. */
  modalSheetMaxWidth: 420,
  /** Max width of a modal when presented as a centered dialog. */
  modalDialogMaxWidth: 560,
  /** Min and max rows of the Add Category icon grid. */
  categoryIconMinPerRow: 4,
  categoryIconMaxPerRow: 6,
} as const;

export type DimensionToken = keyof typeof dimensions;
