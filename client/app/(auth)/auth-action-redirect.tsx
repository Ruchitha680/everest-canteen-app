import { SignedInRedirect } from '../../src/features/auth/components/SignedInRedirect/SignedInRedirect';
import { CompleteProfileScreen } from '../../src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen';

// Routes the HTTPS App Links deep link (Firebase hosting auth-action-redirect)
// to Complete Profile. When Android App Links opens the app directly from the
// emailed link, the path is /auth-action-redirect with mode/oobCode in the
// query — the same parameters CompleteProfileScreen already understands via
// useLocalSearchParams. The everestcanteen:// custom-scheme variant continues
// to land on /complete-profile.
export default function AuthActionRedirect() {
  return (
    <SignedInRedirect>
      <CompleteProfileScreen />
    </SignedInRedirect>
  );
}
