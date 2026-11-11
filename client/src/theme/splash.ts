import { spacing } from './spacing';

export const splash = {
  content: {
    maxWidth: 480,
  },
  logo: {
    minSize: 80,
    preferredWidthRatio: 0.28,
    maxSize: 128,
    radiusRatio: 0.27,
    glyphRatio: 0.55,
    hasTransparentGlyph: true,
  },
  title: {
    minFontSize: 24,
    preferredWidthRatio: 0.06,
    maxFontSize: 36,
    marginTop: spacing.xl,
    compactMarginTop: spacing.sm,
  },
  tagline: {
    fontSize: 16,
    marginTop: spacing.sm,
    compactMarginTop: spacing.xs,
  },
  dots: {
    count: 3,
    size: spacing.sm,
    gap: spacing.sm,
    bottomRatio: 0.12,
    minBottom: spacing.lg,
    pulse: {
      staggerMs: 180,
      upMs: 320,
      downMs: 420,
      minOpacity: 0.55,
      maxOpacity: 1,
      minScale: 1,
      maxScale: 1.35,
    },
  },
  compactViewportHeight: 480,
} as const;

export type Splash = typeof splash;
