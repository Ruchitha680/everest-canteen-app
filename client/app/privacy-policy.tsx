import strings from '../src/constants/strings.json';
import { LegalPage } from '../src/features/legal/components/LegalPage/LegalPage';
import { PrivacyPolicyContent } from '../src/features/legal/components/PrivacyPolicyContent/PrivacyPolicyContent';

export default function PrivacyPolicyRoute() {
  return (
    <LegalPage title={strings.legal.privacyPolicy}>
      <PrivacyPolicyContent />
    </LegalPage>
  );
}
