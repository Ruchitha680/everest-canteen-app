import { LoginScreen } from '../src/features/auth/components/LoginScreen/LoginScreen';
import { useSession } from '../src/features/auth/context/SessionContext';

export default function SignInRoute() {
  const { setRole } = useSession();

  return <LoginScreen onSignIn={setRole} />;
}
