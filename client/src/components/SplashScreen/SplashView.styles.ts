import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';
import { clamp, type Responsive } from '../../utils/responsive';

export const createStyles = (
  theme: Theme,
  responsive: Responsive,
  bottomInset: number = 0,
) => {
  const {
    colors,
    dimensions,
    palette,
    splash,
    spacing,
    splashLogoShadow,
    typography,
  } = theme;
  const { height, width } = responsive;
  const isCompact = height < splash.compactViewportHeight;
  const logoSize = Math.round(
    clamp(
      splash.logo.minSize,
      width * splash.logo.preferredWidthRatio,
      splash.logo.maxSize,
    ),
  );
  const logoRadius = logoSize * splash.logo.radiusRatio;
  const glyphSize = logoSize * splash.logo.glyphRatio;
  const titleFontSize = Math.round(
    clamp(
      splash.title.minFontSize,
      width * splash.title.preferredWidthRatio,
      splash.title.maxFontSize,
    ),
  );
  const titleGap = isCompact
    ? splash.title.compactMarginTop
    : splash.title.marginTop;
  const taglineGap = isCompact
    ? splash.tagline.compactMarginTop
    : splash.tagline.marginTop;
  const dotsBottom = Math.max(
    bottomInset,
    height * splash.dots.bottomRatio,
    splash.dots.minBottom,
  );

  return StyleSheet.create({
    container: {
      flex: 1,
      minHeight: '100%',
      backgroundColor: colors.splashBackground,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
    },
    content: {
      width: '100%',
      maxWidth: splash.content.maxWidth,
      alignItems: 'center',
      justifyContent: 'center',
    },
    logo: {
      width: logoSize,
      height: logoSize,
      borderRadius: logoRadius,
      backgroundColor: splash.logo.hasTransparentGlyph
        ? colors.accent
        : palette.transparent,
      alignItems: 'center',
      justifyContent: 'center',
      ...splashLogoShadow,
    },
    logoImage: {
      width: splash.logo.hasTransparentGlyph ? glyphSize : logoSize,
      height: splash.logo.hasTransparentGlyph ? glyphSize : logoSize,
      borderRadius: splash.logo.hasTransparentGlyph ? 0 : logoRadius,
    },
    title: {
      ...typography.textStyles.splashTitle,
      fontSize: titleFontSize,
      lineHeight: typography.lineHeightFor(titleFontSize),
      marginTop: titleGap,
      textAlign: 'center',
    },
    tagline: {
      ...typography.textStyles.splashTagline,
      marginTop: taglineGap,
      textAlign: 'center',
    },
    dots: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: dotsBottom,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: splash.dots.gap,
    },
    dot: {
      width: splash.dots.size,
      height: splash.dots.size,
      borderRadius: splash.dots.size / 2,
    },
    status: {
      position: 'absolute',
      width: dimensions.hairline,
      height: dimensions.hairline,
      opacity: 0,
      overflow: 'hidden',
    },
    restoreError: {
      alignItems: 'center',
      marginTop: spacing.xl,
      paddingHorizontal: spacing.xl,
    },
    restoreTitle: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.lg,
      color: colors.splashTitle,
      textAlign: 'center',
    },
    restoreMessage: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.splashTagline,
      marginTop: spacing.sm,
      textAlign: 'center',
    },
    retryButton: {
      marginTop: spacing.lg,
      borderWidth: dimensions.borderWidthStrong,
      borderColor: colors.splashTitle,
      borderRadius: theme.radius.control,
      paddingVertical: spacing.sm + spacing.xs,
      paddingHorizontal: spacing.xl,
    },
    retryLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.splashTitle,
    },
  });
};
