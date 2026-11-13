import { useEffect, useMemo, useRef } from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { motion } from '../../theme/motion';
import { LoadingIndicator } from './LoadingIndicator';

type LoadingSkeletonVariant = 'menu' | 'order' | 'ticket';

const SKELETON_PULSE_MIN_OPACITY = 0.55;

interface LoadingSkeletonListProps {
  label: string;
  variant: LoadingSkeletonVariant;
  testID: string;
}

function SkeletonBlock({
  style,
  testID,
}: {
  style: StyleProp<ViewStyle>;
  testID: string;
}) {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      return undefined;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: SKELETON_PULSE_MIN_OPACITY,
          duration: motion.duration.long1,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: motion.duration.long1,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [opacity, reducedMotion]);

  return <Animated.View style={[style, { opacity }]} testID={testID} />;
}

export function LoadingSkeletonList({
  label,
  variant,
  testID,
}: LoadingSkeletonListProps) {
  const theme = useTheme();
  const styles = useMemo(() => {
    const { colors, radius, spacing } = theme;
    const bar = {
      backgroundColor: colors.track,
      borderRadius: radius.control,
    } as const;
    const cardBase = {
      width: '100%' as const,
      borderRadius: radius.ticketCard,
      backgroundColor: colors.card,
      borderColor: colors.borderSoft,
      borderWidth: 1,
      ...theme.shadow,
    };
    return {
      list: { gap: spacing.md, paddingBottom: spacing.xl },
      menuCard: {
        ...cardBase,
        minHeight: 132,
        padding: spacing.md,
        flexDirection: 'row' as const,
        alignItems: 'center' as const,
        gap: spacing.md,
      },
      menuThumb: { ...bar, width: 100, height: 100, flexShrink: 0 },
      menuContent: { flex: 1, minWidth: 0, gap: spacing.sm },
      menuTitle: { ...bar, width: '68%' as const, height: 18 },
      menuDescription: { ...bar, width: '42%' as const, height: 14 },
      menuFooter: {
        flexDirection: 'row' as const,
        justifyContent: 'space-between' as const,
        alignItems: 'center' as const,
        marginTop: spacing.md,
      },
      menuPrice: { ...bar, width: 72, height: 18 },
      menuAction: {
        ...bar,
        width: 96,
        height: 32,
        borderRadius: radius.control,
      },
      orderCard: {
        ...cardBase,
        minHeight: 104,
        padding: spacing.md,
        gap: spacing.sm,
      },
      orderTop: {
        flexDirection: 'row' as const,
        justifyContent: 'space-between' as const,
        alignItems: 'center' as const,
      },
      orderTitle: { ...bar, width: '36%' as const, height: 16 },
      orderBadge: { ...bar, width: 80, height: 24, borderRadius: 16 },
      orderSubline: { ...bar, width: '82%' as const, height: 12 },
      divider: {
        height: 1,
        backgroundColor: colors.borderSoft,
        marginVertical: spacing.xs,
      },
      orderFooter: {
        flexDirection: 'row' as const,
        justifyContent: 'space-between' as const,
        alignItems: 'center' as const,
      },
      orderFooterMain: { ...bar, width: '48%' as const, height: 13 },
      orderFooterEnd: { ...bar, width: '18%' as const, height: 13 },
      ticketCard: {
        ...cardBase,
        minHeight: 148,
        padding: spacing.md,
        gap: spacing.xs + 2,
      },
      ticketTitle: { ...bar, width: '48%' as const, height: 14 },
      ticketTopLine: {
        flexDirection: 'row' as const,
        justifyContent: 'space-between' as const,
        alignItems: 'center' as const,
      },
      ticketBadge: { ...bar, width: 78, height: 22, borderRadius: 16 },
      ticketLine: { ...bar, width: '92%' as const, height: 11 },
      ticketMeta: { flexDirection: 'row' as const, gap: spacing.sm },
      ticketMetaOne: { ...bar, width: '38%' as const, height: 11 },
      ticketMetaTwo: { ...bar, width: '24%' as const, height: 11 },
      ticketThumb: {
        ...bar,
        width: 108,
        height: 38,
        marginTop: spacing.xs,
        borderRadius: radius.field,
      },
    };
  }, [theme]);

  const renderCard = (index: number) => {
    if (variant === 'menu') {
      return (
        <View key={index} style={styles.menuCard} testID={`${testID}-card`}>
          <SkeletonBlock style={styles.menuThumb} testID={`${testID}-block`} />
          <View style={styles.menuContent}>
            <SkeletonBlock
              style={styles.menuTitle}
              testID={`${testID}-block`}
            />
            <SkeletonBlock
              style={styles.menuDescription}
              testID={`${testID}-block`}
            />
            <View style={styles.menuFooter}>
              <SkeletonBlock
                style={styles.menuPrice}
                testID={`${testID}-block`}
              />
              <SkeletonBlock
                style={styles.menuAction}
                testID={`${testID}-block`}
              />
            </View>
          </View>
        </View>
      );
    }

    if (variant === 'order') {
      return (
        <View key={index} style={styles.orderCard} testID={`${testID}-card`}>
          <View style={styles.orderTop}>
            <SkeletonBlock
              style={styles.orderTitle}
              testID={`${testID}-block`}
            />
            <SkeletonBlock
              style={styles.orderBadge}
              testID={`${testID}-block`}
            />
          </View>
          <SkeletonBlock
            style={styles.orderSubline}
            testID={`${testID}-block`}
          />
          <View style={styles.divider} />
          <View style={styles.orderFooter}>
            <SkeletonBlock
              style={styles.orderFooterMain}
              testID={`${testID}-block`}
            />
            <SkeletonBlock
              style={styles.orderFooterEnd}
              testID={`${testID}-block`}
            />
          </View>
        </View>
      );
    }

    return (
      <View key={index} style={styles.ticketCard} testID={`${testID}-card`}>
        <View style={styles.ticketTopLine}>
          <SkeletonBlock
            style={styles.ticketTitle}
            testID={`${testID}-block`}
          />
          <SkeletonBlock
            style={styles.ticketBadge}
            testID={`${testID}-block`}
          />
        </View>
        <SkeletonBlock style={styles.ticketLine} testID={`${testID}-block`} />
        <View style={styles.ticketMeta}>
          <SkeletonBlock
            style={styles.ticketMetaOne}
            testID={`${testID}-block`}
          />
          <SkeletonBlock
            style={styles.ticketMetaTwo}
            testID={`${testID}-block`}
          />
        </View>
        <SkeletonBlock style={styles.ticketThumb} testID={`${testID}-block`} />
      </View>
    );
  };

  return (
    <View testID={testID}>
      <View
        style={{
          paddingTop: theme.spacing.md,
          paddingBottom: theme.spacing.lg,
        }}
      >
        <LoadingIndicator label={label} />
      </View>
      <View style={styles.list} accessibilityElementsHidden>
        {[0, 1, 2].map(renderCard)}
      </View>
    </View>
  );
}
