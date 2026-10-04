import { memo, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SquarePen } from 'lucide-react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { MenuItem } from '../../types';
import { DEFAULT_MAX_QUANTITY } from '../../data/menuData';
import { createStyles } from './MenuItemCard.styles';
import { FoodImage } from '../FoodImage/FoodImage';
import { QuantityStepper } from '../../../../components/QuantityStepper/QuantityStepper';

interface MenuItemCardProps {
  item: MenuItem;
  role: 'chef' | 'user';
  quantity?: number;
  onIncrement?: (itemId: string) => void;
  onDecrement?: (itemId: string) => void;
  onEdit?: (itemId: string) => void;
  onHideToggle?: (itemId: string) => void;
  onDelete?: (itemId: string) => void;
}

export const MenuItemCard = memo(function MenuItemCard({
  item,
  role,
  quantity = 0,
  onIncrement,
  onDecrement,
  onEdit,
  onHideToggle,
  onDelete,
}: MenuItemCardProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, { scale: responsive.scale }),
    [theme, responsive.scale],
  );
  const isChef = role === 'chef';
  const unavailable = !item.isAvailable;

  return (
    // The wrapper is unstyled so `layout` only slides it. Putting the layout
    // animation on the card itself would resize the element that owns the
    // border and radius, and the border stretches for the length of it.
    <Animated.View layout={LinearTransition.duration(motion.duration.medium1)}>
      <View style={styles.card} testID={`menu-item-${item.id}`}>
        <View style={styles.body}>
          <View style={styles.thumb}>
            <FoodImage
              uri={item.imageUrl}
              label={item.name}
              desaturated={unavailable}
            />
            {unavailable ? (
              <Animated.View
                entering={FadeIn.duration(motion.duration.short4)}
                style={styles.badgeRow}
              >
                <View
                  style={styles.unavailableBadge}
                  testID="item-unavailable-badge"
                >
                  <Text style={styles.unavailableText}>
                    {strings.menu.unavailableBadge}
                  </Text>
                </View>
              </Animated.View>
            ) : null}
          </View>
          {/* Copy + actions live in one column so the photo above stays
            flush with the card's top and bottom edges. */}
          <View style={[styles.side, unavailable && styles.contentMuted]}>
            <View style={styles.content}>
              <Text numberOfLines={1} style={styles.name}>
                {item.name}
              </Text>
              <Text numberOfLines={2} style={styles.description}>
                {item.description}
              </Text>
              <View style={styles.priceRow}>
                <Text style={styles.price}>{`₹${item.price}`}</Text>
                {item.minQuantity !== null ? (
                  <Text
                    style={styles.minNote}
                  >{`Min. ${item.minQuantity}`}</Text>
                ) : null}
              </View>
            </View>
            {isChef ? (
              <View style={styles.footer} testID="chef-actions">
                <Pressable
                  testID={`edit-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${strings.menu.editItem} ${item.name}`}
                  onPress={() => {
                    onEdit?.(item.id);
                  }}
                  style={styles.actionPill}
                >
                  <SquarePen
                    size={styles.actionIcon.fontSize}
                    color={theme.colors.textSecondary}
                  />
                  <Text style={styles.actionLabel}>
                    {strings.menu.editItem}
                  </Text>
                </Pressable>
                <Pressable
                  testID={`hide-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${unavailable ? strings.menu.showItem : strings.menu.hideItem} ${item.name}`}
                  onPress={() => {
                    onHideToggle?.(item.id);
                  }}
                  style={[styles.actionPill, unavailable && styles.restorePill]}
                >
                  <Feather
                    name={unavailable ? 'eye' : 'eye-off'}
                    size={styles.actionIcon.fontSize}
                    color={
                      unavailable
                        ? theme.colors.accent
                        : theme.colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.actionLabel,
                      unavailable && styles.restoreLabel,
                    ]}
                  >
                    {unavailable
                      ? strings.menu.showItem
                      : strings.menu.hideItem}
                  </Text>
                </Pressable>
                <Pressable
                  testID={`delete-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${strings.menu.deleteItem} ${item.name}`}
                  onPress={() => {
                    onDelete?.(item.id);
                  }}
                  style={[styles.actionPill, styles.deletePill]}
                >
                  <Feather
                    name="trash-2"
                    size={styles.actionIcon.fontSize}
                    color={theme.colors.delete}
                  />
                  <Text style={[styles.actionLabel, styles.deleteLabel]}>
                    {strings.menu.deleteItem}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.stepperRow}>
                <QuantityStepper
                  disabled={unavailable}
                  quantity={quantity}
                  min={item.minQuantity ?? undefined}
                  allowEmpty
                  collapseAtMin
                  max={item.maxQuantity ?? DEFAULT_MAX_QUANTITY}
                  onIncrement={
                    onIncrement ? () => onIncrement(item.id) : () => {}
                  }
                  onDecrement={
                    onDecrement ? () => onDecrement(item.id) : () => {}
                  }
                />
              </View>
            )}
          </View>
        </View>
      </View>
    </Animated.View>
  );
});
