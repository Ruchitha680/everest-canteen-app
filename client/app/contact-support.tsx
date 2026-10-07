import strings from '../src/constants/strings.json';
import { ScreenTransition } from '../src/components/ScreenTransition/ScreenTransition';
import { LegalPage } from '../src/features/legal/components/LegalPage/LegalPage';
import { ContactSupportContent } from '../src/features/legal/components/ContactSupportContent/ContactSupportContent';

export default function ContactSupportRoute() {
  return (
    <ScreenTransition>
      <LegalPage title={strings.legal.contactSupport}>
        <ContactSupportContent />
      </LegalPage>
    </ScreenTransition>
  );
}
