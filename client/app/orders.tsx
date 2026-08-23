import strings from '../src/constants/strings.json';
import { StubScreen } from '../src/features/menu/components/StubScreen/StubScreen';

/**
 * Orders is a navigation stub in this feature (spec 006 open question) — the
 * route exists so tabs work, content ships later.
 */
export default function OrdersRoute() {
  return <StubScreen message={strings.menu.ordersStub} />;
}
