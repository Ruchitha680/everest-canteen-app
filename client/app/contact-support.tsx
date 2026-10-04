import strings from '../src/constants/strings.json';
import { LegalPage } from '../src/features/legal/components/LegalPage/LegalPage';
import { ContactSupportContent } from '../src/features/legal/components/ContactSupportContent/ContactSupportContent';

export default function ContactSupportRoute() {
  return (
    <LegalPage title={strings.legal.contactSupport}>
      <ContactSupportContent />
    </LegalPage>
  );
}
