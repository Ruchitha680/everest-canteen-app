import strings from '../src/constants/strings.json';
import { ScreenTransition } from '../src/components/ScreenTransition/ScreenTransition';
import { LegalPage } from '../src/features/legal/components/LegalPage/LegalPage';
import { PrivacyPolicyContent } from '../src/features/legal/components/PrivacyPolicyContent/PrivacyPolicyContent';

export default function PrivacyPolicyRoute() {
  return (
    <ScreenTransition>
      <LegalPage title={strings.legal.privacyPolicy}>
        <PrivacyPolicyContent />
      </LegalPage>
    </ScreenTransition>
  );
}
