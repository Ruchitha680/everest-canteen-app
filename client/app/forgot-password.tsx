import { ScreenTransition } from '../src/components/ScreenTransition/ScreenTransition';
import { ForgotPasswordScreen } from '../src/features/auth/screens/ForgotPasswordScreen/ForgotPasswordScreen';

export default function ForgotPasswordRoute() {
  return (
    <ScreenTransition>
      <ForgotPasswordScreen />
    </ScreenTransition>
  );
}
