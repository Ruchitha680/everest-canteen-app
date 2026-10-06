import { CompleteProfileScreen } from '../../../src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen';

// Routes the email link's own URL to Complete Profile. With
// handleCodeInApp:true Firebase emails a link at
// <authDomain>/__/auth/action?mode=signIn&oobCode=...&continueUrl=... — the
// auth domain is the App-Links-verified web.app host, so Android App Links
// delivers this full URL to the app. mode/oobCode are read by
// CompleteProfileScreen via useLocalSearchParams, same as the
// /auth-action-redirect and everestcanteen://complete-profile variants.
export default function AuthAction() {
  return <CompleteProfileScreen />;
}
