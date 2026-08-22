import { Redirect, useLocalSearchParams } from 'expo-router';

import { isRole } from '../src/features/auth/types';
import { MenuScreen } from '../src/features/menu/components/MenuScreen/MenuScreen';

export default function MenuRoute() {
  const { role } = useLocalSearchParams<{ role?: string }>();

  if (!isRole(role)) {
    return <Redirect href="/sign-in" />;
  }

  return <MenuScreen role={role} />;
}
