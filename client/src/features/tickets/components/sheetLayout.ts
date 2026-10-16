/**
 * The sheet must never outgrow the viewport so its scroll area can take over.
 * The keyboard-aware shrink is handled by the shared AppModal wrapper.
 */
export function maxSheetHeight(windowHeight: number): number {
  return Math.min(Math.round(windowHeight * 0.92), 680);
}
