import { AppText as Text } from '../../../../components/AppText/AppText';
import { memo, useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeIn } from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { haptics } from '../../../../utils/haptics';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { MenuItem } from '../../types';
import type { Role } from '../../../auth/types';
import { DEFAULT_MAX_QUANTITY } from '../../data/menuData';
import { createStyles } from './MenuItemCard.styles';
import { FoodImage } from '../FoodImage/FoodImage';
import { QuantityStepper } from '../../../../components/QuantityStepper/QuantityStepper';

interface MenuItemCardProps {
  item: MenuItem;
  role: Role;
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
  const isChef = role === 'chef';
  const styles = useMemo(
    () =>
      createStyles(theme, {
        scale: responsive.scale,
        chef: isChef,
      }),
    [theme, responsive.scale, isChef],
  );
  const unavailable = !item.isAvailable;
  const availabilityIcon = item.isAvailable ? 'eye' : 'eye-off';
  const availabilityLabel = item.isAvailable
    ? strings.menu.showItem
    : strings.menu.hideItem;

  return (
    <View style={styles.card} testID={`menu-item-${item.id}`}>
      <View style={styles.body}>
        <View style={styles.thumb} testID={`menu-thumb-${item.id}`}>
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
        <View style={[styles.side, unavailable && styles.contentMuted]}>
          <View style={styles.content}>
            <Text numberOfLines={1} style={styles.name}>
              {item.name}
            </Text>
            <Text numberOfLines={2} style={styles.description}>
              {item.description}
            </Text>
            {item.minQuantity !== null ? (
              <Text style={styles.minNote}>
                {strings.menu.minQuantityNote.replace(
                  '{minQty}',
                  String(item.minQuantity),
                )}
              </Text>
            ) : null}
            {isChef ? (
              <View style={styles.priceRow}>
                <Text style={styles.price}>{`₹${item.price}`}</Text>
              </View>
            ) : null}
          </View>
          {!isChef ? (
            <View style={styles.footerRow} testID={`menu-footer-${item.id}`}>
              <Text style={styles.price}>{`₹${item.price}`}</Text>
              <View style={styles.actionSlot}>
                {unavailable ? (
                  <Pressable
                    testID={`add-to-cart-${item.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.name} ${strings.menu.unavailableToday}`}
                    accessibilityState={{ disabled: true }}
                    disabled
                    style={styles.unavailableLabel}
                  >
                    <Text style={styles.unavailableLabelText}>
                      {strings.menu.unavailableToday}
                    </Text>
                  </Pressable>
                ) : quantity === 0 ? (
                  <Pressable
                    testID={`add-to-cart-${item.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={strings.menu.addToCartAccessibilityLabel.replace(
                      '{name}',
                      item.name,
                    )}
                    accessibilityState={{ disabled: false }}
                    onPress={() => {
                      haptics.light();
                      onIncrement?.(item.id);
                    }}
                    style={({ pressed }) => [
                      styles.addButton,
                      pressed && styles.actionPressed,
                    ]}
                  >
                    <Feather
                      name="plus"
                      size={16}
                      color={theme.colors.onPrimary}
                    />
                    <Text style={styles.addButtonLabel}>
                      {strings.menu.addToCart}
                    </Text>
                  </Pressable>
                ) : (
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
                )}
              </View>
            </View>
          ) : null}
        </View>
      </View>

      {isChef ? (
        <View style={styles.actionsRow} testID="chef-actions">
          <Pressable
            testID={`edit-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${strings.menu.editItem} ${item.name}`}
            onPress={() => {
              onEdit?.(item.id);
            }}
            style={({ pressed }) => [
              styles.actionButton,
              styles.editButton,
              pressed && styles.actionPressed,
            ]}
          >
            <Feather
              name="edit-2"
              size={styles.actionIcon.fontSize}
              color={theme.colors.text}
            />
            <Text numberOfLines={1} style={styles.actionLabel}>
              {strings.menu.editItem}
            </Text>
          </Pressable>

          <Pressable
            testID={`hide-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${availabilityLabel} ${item.name}`}
            onPress={() => {
              onHideToggle?.(item.id);
            }}
            style={({ pressed }) => [
              styles.actionButton,
              item.isAvailable
                ? styles.availabilityActivePill
                : styles.availabilityPausedPill,
              pressed && styles.actionPressed,
            ]}
          >
            <Feather
              name={availabilityIcon}
              size={styles.actionIcon.fontSize}
              color={
                item.isAvailable
                  ? theme.colors.textOnSurface
                  : theme.colors.muted
              }
            />
            <Text
              numberOfLines={1}
              style={[
                styles.actionLabel,
                item.isAvailable
                  ? styles.availabilityActiveLabel
                  : styles.availabilityPausedLabel,
              ]}
            >
              {availabilityLabel}
            </Text>
          </Pressable>

          <Pressable
            testID={`delete-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${strings.menu.deleteItem} ${item.name}`}
            onPress={() => {
              onDelete?.(item.id);
            }}
            style={({ pressed }) => [
              styles.actionButton,
              styles.deletePill,
              pressed && styles.actionPressed,
            ]}
          >
            <Feather
              name="trash-2"
              size={styles.actionIcon.fontSize}
              color={theme.colors.delete}
            />
            <Text numberOfLines={1} style={styles.deleteLabel}>
              {strings.menu.deleteItem}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
});
