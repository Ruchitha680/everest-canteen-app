import { AppText as Text } from '../../../../components/AppText/AppText';
import { memo, useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SquarePen } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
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
  const stackedActions = responsive.width < 420;
  const styles = useMemo(
    () => createStyles(theme, { scale: responsive.scale, stackedActions }),
    [theme, responsive.scale, stackedActions],
  );
  const isChef = role === 'chef';
  const unavailable = !item.isAvailable;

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
            <View style={styles.priceRow}>
              <Text style={styles.price}>{`₹${item.price}`}</Text>
              {item.minQuantity !== null ? (
                <Text style={styles.minNote}>
                  {strings.menu.minQuantityNote.replace(
                    '{minQty}',
                    String(item.minQuantity),
                  )}
                </Text>
              ) : null}
            </View>
          </View>
          {!isChef ? (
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
          ) : null}
        </View>
      </View>
      {isChef ? (
        <View
          style={[styles.footer, stackedActions && styles.footerStacked]}
          testID="chef-actions"
        >
          <Pressable
            testID={`edit-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${strings.menu.editItem} ${item.name}`}
            onPress={() => {
              onEdit?.(item.id);
            }}
            style={[
              styles.actionPill,
              stackedActions && styles.actionPillStacked,
            ]}
          >
            <SquarePen
              size={styles.actionIcon.fontSize}
              color={theme.colors.textSecondary}
            />
            <Text numberOfLines={1} style={styles.actionLabel}>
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
            style={[
              styles.actionPill,
              stackedActions && styles.actionPillStacked,
              unavailable && styles.restorePill,
            ]}
          >
            <Feather
              name={unavailable ? 'eye' : 'eye-off'}
              size={styles.actionIcon.fontSize}
              color={
                unavailable ? theme.colors.accent : theme.colors.textSecondary
              }
            />
            <Text
              numberOfLines={1}
              style={[styles.actionLabel, unavailable && styles.restoreLabel]}
            >
              {unavailable ? strings.menu.showItem : strings.menu.hideItem}
            </Text>
          </Pressable>
          <Pressable
            testID={`delete-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${strings.menu.deleteItem} ${item.name}`}
            onPress={() => {
              onDelete?.(item.id);
            }}
            style={[
              styles.actionPill,
              stackedActions && styles.actionPillStacked,
              styles.deletePill,
            ]}
          >
            <Feather
              name="trash-2"
              size={styles.actionIcon.fontSize}
              color={theme.colors.delete}
            />
            <Text
              numberOfLines={1}
              style={[styles.actionLabel, styles.deleteLabel]}
            >
              {strings.menu.deleteItem}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
});
