import strings from '../src/constants/strings.json';
import { ScreenTransition } from '../src/components/ScreenTransition/ScreenTransition';
import { LegalPage } from '../src/features/legal/components/LegalPage/LegalPage';
import { TermsOfServiceContent } from '../src/features/legal/components/TermsOfServiceContent/TermsOfServiceContent';

export default function TermsOfServiceRoute() {
  return (
    <ScreenTransition>
      <LegalPage title={strings.legal.termsOfService}>
        <TermsOfServiceContent />
      </LegalPage>
    </ScreenTransition>
  );
}
