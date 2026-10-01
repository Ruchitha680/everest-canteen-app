import { motion } from '../../theme/motion';

export const DEFAULT_TOAST_DURATION_MS = 3000;

/** Held this long before the exit begins, on top of `DEFAULT_TOAST_DURATION_MS`. */
export const TOAST_ENTER_DURATION_MS = motion.transition.toast.enter;
export const TOAST_EXIT_DURATION_MS = motion.transition.toast.exit;
