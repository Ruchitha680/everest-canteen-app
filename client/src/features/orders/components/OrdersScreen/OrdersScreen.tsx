import { Pressable, ScrollView, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { useCart } from '../../../cart/context/CartContext';
import { useMenuData } from '../../../menu/context/MenuDataContext';
import { AppHeader } from '../../../menu/components/AppHeader/AppHeader';
import { BottomTabBar } from '../../../menu/components/BottomTabBar/BottomTabBar';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import { FoodImage } from '../../../menu/components/FoodImage/FoodImage';
import { QuantityStepper } from '../../../../components/QuantityStepper/QuantityStepper';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './OrdersScreen.styles';

type StatusTab = 'ongoing' | 'delivered';

const STATUS_TABS: StatusTab[] = ['ongoing', 'delivered'];

export function OrdersScreen({ isCompact = false }: { isCompact?: boolean }) {
  const session = useSession();
  const theme = useTheme();
  const styles = createStyles(theme);
  const router = useRouter();
  const cart = useCart();
  const { items } = useMenuData();
  const [statusTab, setStatusTab] = useState<StatusTab>('ongoing');

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }
  const role = session.role;

  function handleTabSelect(tab: 'menu' | 'orders' | 'tickets'): void {
    if (tab === 'orders') {
      return;
    }
    router.push(`/${tab}`);
  }

  const lines =
    statusTab === 'ongoing'
      ? Object.entries(cart.quantities)
          .map(([itemId, qty]) => {
            const item = items.find((candidate) => candidate.id === itemId);
            return item && qty > 0
              ? {
                  id: itemId,
                  name: item.name,
                  price: item.price,
                  imageUrl: item.imageUrl,
                  qty,
                }
              : null;
          })
          .filter((line): line is NonNullable<typeof line> => line !== null)
      : [];

  return (
    <View style={styles.screen}>
      <AppHeader
        role={role}
        isCompact={isCompact}
        activeTab="orders"
        onSelectTab={handleTabSelect}
        ordersDot={cart.hasItems}
      />

      <View style={styles.body}>
        <SegmentedToggle
          options={STATUS_TABS.map((tab) => ({
            key: tab,
            label: strings.orders[tab],
          }))}
          activeKey={statusTab}
          onChange={(key) => setStatusTab(key as StatusTab)}
          testIDPrefix="status-tab"
        />

        {statusTab === 'delivered' ? (
          <View style={styles.emptyScreen}>
            <CenteredState
              emoji="📦"
              message={strings.orders.deliveredEmpty}
              testID="orders-delivered-empty"
            />
          </View>
        ) : (
          <>
            <Text style={styles.heading}>{strings.orders.title}</Text>
            {lines.length === 0 ? (
              <View
                style={[styles.bigCard, styles.emptyCard]}
                testID="orders-empty"
              >
                <MaterialIcons
                  name="shopping-cart"
                  size={48}
                  color={theme.colors.muted}
                  testID="orders-empty-icon"
                />
                <Text style={styles.emptyText}>{strings.orders.empty}</Text>
              </View>
            ) : (
              <ScrollView style={styles.list}>
                <View style={styles.bigCard}>
                  {lines.map((line, index) => (
                    <View
                      key={line.id}
                      testID={`order-line-${line.id}`}
                      style={[
                        styles.lineRow,
                        index < lines.length - 1 && styles.lineDivider,
                      ]}
                    >
                      <View style={styles.imageBox}>
                        <FoodImage uri={line.imageUrl} label={line.name} />
                      </View>
                      <View style={styles.lineInfo}>
                        <Text style={styles.name}>{line.name}</Text>
                        <Text style={styles.price}>{`₹${line.price}`}</Text>
                      </View>
                      <QuantityStepper
                        quantity={line.qty}
                        onIncrement={() => cart.increment(line.id)}
                        onDecrement={() => cart.decrement(line.id)}
                        testID={`cart-stepper-${line.id}`}
                      />
                      <Pressable
                        testID={`cart-remove-${line.id}`}
                        onPress={() => cart.remove(line.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`${strings.orders.removeItem} ${line.name}`}
                        style={styles.removeButton}
                        hitSlop={8}
                      >
                        <MaterialIcons
                          name="close"
                          size={20}
                          color={theme.colors.muted}
                        />
                      </Pressable>
                    </View>
                  ))}
                  <View style={styles.totalBand}>
                    <Text style={styles.totalLabel}>
                      {`${strings.orders.totalLabel} · ${
                        lines.length === 1
                          ? strings.orders.itemsCountOne.replace('{count}', '1')
                          : strings.orders.itemsCountOther.replace(
                              '{count}',
                              String(lines.length),
                            )
                      }`}
                    </Text>
                    <Text style={styles.totalValue} testID="orders-grand-total">
                      {`₹${lines.reduce(
                        (sum, line) => sum + line.price * line.qty,
                        0,
                      )}`}
                    </Text>
                  </View>
                </View>
              </ScrollView>
            )}
          </>
        )}
      </View>

      {isCompact ? (
        <View style={styles.bottomBar}>
          <BottomTabBar
            activeTab="orders"
            onSelect={(tab) =>
              handleTabSelect(tab as 'menu' | 'orders' | 'tickets')
            }
            ordersDot={cart.hasItems}
          />
        </View>
      ) : null}
    </View>
  );
}
