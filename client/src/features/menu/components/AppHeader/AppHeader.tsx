import { useMemo } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { Role } from '../../../auth/types';
import type { MenuTab, ServiceStatus } from '../../types';
import { createStyles } from './AppHeader.styles';
import { HeaderGreeting } from './components/HeaderGreeting';
import { HeaderNav } from './components/HeaderNav';
import { HeaderRight } from './components/HeaderRight';

interface AppHeaderProps {
  role: Role;
  userEmail?: string | null;
  isCompact?: boolean;
  activeTab?: MenuTab;
  onSelectTab?: (tab: MenuTab) => void;
  status?: ServiceStatus;
  isSavingStatus?: boolean;
  onToggleStatus?: () => void;
  ordersCount?: number;
  disabled?: boolean;
}

export function AppHeader({
  role,
  userEmail,
  isCompact,
  activeTab = 'menu',
  onSelectTab,
  status,
  isSavingStatus = false,
  onToggleStatus,
  ordersCount = 0,
  disabled = false,
}: AppHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const responsive = useResponsive();
  const isChef = role === 'chef';
  const compact = isCompact ?? false;
  const styles = useMemo(
    () =>
      createStyles(theme, {
        compact,
        topInset: insets.top,
        gutter: responsive.gutter,
      }),
    [theme, compact, insets.top, responsive.gutter],
  );

  return (
    <View style={styles.header} testID="app-header">
      <View style={[styles.row, styles.maxWidth]}>
        <HeaderGreeting
          role={role}
          userEmail={userEmail}
          compact={compact}
          isChef={isChef}
          activeTab={activeTab}
          status={status}
          topInset={insets.top}
        />
        {!compact ? (
          <HeaderNav
            activeTab={activeTab}
            onSelectTab={onSelectTab}
            disabled={disabled}
            compact={compact}
            ordersCount={ordersCount}
            topInset={insets.top}
          />
        ) : null}
        <HeaderRight
          role={role}
          userEmail={userEmail}
          isChef={isChef}
          isCompact={compact}
          status={status}
          isSavingStatus={isSavingStatus}
          onToggleStatus={onToggleStatus}
          disabled={disabled}
          topInset={insets.top}
        />
      </View>
    </View>
  );
}
