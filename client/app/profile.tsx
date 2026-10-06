import { Redirect, useLocalSearchParams } from 'expo-router';

import { AuthGuard } from '../src/features/auth/components/AuthGuard/AuthGuard';
import { isRole, type Role } from '../src/features/auth/types';
import { useSession } from '../src/features/auth/context/SessionContext';
import { ProfileScreen } from '../src/features/profile/components/ProfileScreen/ProfileScreen';


export default function ProfileRoute() {
  return (
    <AuthGuard>
      <ProfileGate />
    </AuthGuard>
  );
}

function ProfileGate() {
  const params = useLocalSearchParams<{ role?: string }>();
  const session = useSession();

  
  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  const sessionRole: Role = session.role;
  if (!isRole(params.role) || params.role !== sessionRole) {
    return <Redirect href={`/menu?role=${sessionRole}`} />;
  }

  return <ProfileScreen role={sessionRole} />;
}
