import strings from '../src/constants/strings.json';
import { LegalPage } from '../src/features/legal/components/LegalPage/LegalPage';
import { RefundCancellationContent } from '../src/features/legal/components/RefundCancellationContent/RefundCancellationContent';

export default function RefundCancellationRoute() {
  return (
    <LegalPage title={strings.legal.refundCancellation}>
      <RefundCancellationContent />
    </LegalPage>
  );
}
