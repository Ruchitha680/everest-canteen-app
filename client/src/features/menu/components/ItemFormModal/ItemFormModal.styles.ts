import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  fonts,
}: Theme) =>
  StyleSheet.create({
    sheet: {
      gap: spacing.md,
      paddingBottom: spacing.md,
      flexShrink: 1,
    },
    scroll: {
      flexShrink: 1,
    },
    sheetContent: {
      gap: spacing.xs + 2,
    },
    fieldBlock: {
      gap: spacing.xs,
    },
    label: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.heading,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.heading,
      marginBottom: spacing.sm,
    },
    fieldRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    halfField: {
      flex: 1,
      gap: spacing.xs,
    },
    stepperSlot: {
      flexDirection: 'row',
    },
    /**
     * The photo box in both of its states. It carries only the shape the two
     * states share - each of them sets its own size and border.
     */
    photoTile: {
      borderRadius: radius.control,
      /**
       * Without this the photo paints straight over the rounded border and
       * square corners show through the radius.
       */
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    photoPreview: {
      width: '100%',
      height: '100%',
    },
    /**
     * With a photo in it the box is the photo and nothing else. Same footprint
     * as the empty state, so the field does not jump when a photo arrives, and
     * the picture is fitted whole inside it.
     */
    photoFrame: {
      width: '100%',
      height: 150,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    /**
     * The empty state: a dashed drop zone rather than a plain box, because
     * "nothing here yet, add something" is a different affordance from "this is
     * the photo, tap to swap it". It runs the full width of the sheet so its
     * border lines up with the description field above it, and the dashes read
     * as an opening to fill.
     */
    photoDropTile: {
      width: '100%',
      height: 150,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.accent,
    },
    photoDropContent: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
    },
    photoDropHint: {
      fontFamily: fonts.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    photoNotice: {
      fontFamily: fonts.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
    },
    /**
     * While the photo is being read or written the box is no longer a button,
     * so it is dimmed rather than left looking tappable.
     */
    photoTileBusy: {
      opacity: 0.5,
    },
    /**
     * The spinner rides on the box the chef tapped. `position: absolute` with
     * every edge pinned makes it cover the whole box without the box growing
     * around it.
     */
    photoBusyVeil: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photoBusySpinner: {
      transform: [{ scale: 1.1 }],
    },
    photoUploading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    photoUploadingSpinner: {
      marginRight: spacing.xs,
    },
    photoUploadingText: {
      fontFamily: fonts.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
    },
    /**
     * The confirmation replaces the form, and it is the same bordered box the
     * chef filled in - now holding the stored photo with the outcome said
     * underneath it.
     */
    uploadSuccess: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      paddingVertical: spacing.md,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.success,
    },
    uploadSuccessImage: {
      width: '100%',
      height: 180,
    },
    uploadSuccessRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    uploadSuccessText: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.success,
    },
    errorText: {
      fontFamily: fonts.medium,
      fontSize: typography.size.xs,
      color: colors.error,
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
    button: {
      borderRadius: radius.statusPill,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.lg,
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    primaryButton: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    primaryButtonDisabled: {
      backgroundColor: colors.disabledSurface,
      borderColor: colors.disabledSurface,
    },
    buttonLabel: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    primaryLabel: {
      color: colors.textOnAccent,
    },
  });
