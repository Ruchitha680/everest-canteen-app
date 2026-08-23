import strings from '../src/constants/strings.json';
import { StubScreen } from '../src/features/menu/components/StubScreen/StubScreen';

/**
 * Tickets is a navigation stub in this feature (spec 006 open question) — the
 * route exists so tabs work, content ships later.
 */
export default function TicketsRoute() {
  return <StubScreen message={strings.menu.ticketsStub} />;
}
