import strings from '../../../../constants/strings.json';
import { Card } from '../../../../components/Card/Card';
import { radius } from '../../../../theme/radius';
import type { ProfileView } from '../../types';
import { ProfileInfoRow } from './ProfileInfoRow';

export function ProfileAccountCard({ profile }: { profile: ProfileView }) {
  const hasEmail = Boolean(profile.email);
  const hasPhone = Boolean(profile.phoneNumber);

  return (
    <Card testID="profile-card-account" padding="tight" radius={radius.field}>
      <ProfileInfoRow
        label={strings.profile.rows.fullName}
        value={profile.displayName}
        isLast={!hasEmail && !hasPhone}
      />
      {hasEmail ? (
        <ProfileInfoRow
          label={strings.profile.rows.email}
          value={profile.email!}
          isLast={!hasPhone}
        />
      ) : null}
      {hasPhone ? (
        <ProfileInfoRow
          label={strings.profile.rows.phone}
          value={profile.phoneNumber!}
          isLast
        />
      ) : null}
    </Card>
  );
}
