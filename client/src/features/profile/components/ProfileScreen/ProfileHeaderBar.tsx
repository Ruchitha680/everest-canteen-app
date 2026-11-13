import { useRouter } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { ScreenBackHeader } from '../../../../components/ScreenBackHeader/ScreenBackHeader';
import type { Role } from '../../../auth/types';

export function ProfileHeaderBar({
  role,
  topInset,
}: {
  role: Role;
  topInset: number;
}) {
  const router = useRouter();

  return (
    <ScreenBackHeader
      title={strings.profile.title}
      backAccessibilityLabel={strings.common.backAccessibilityLabel}
      topInset={topInset}
      variant="profile"
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace(`/menu?role=${role}`);
        }
      }}
      testIDPrefix="profile"
    />
  );
}
