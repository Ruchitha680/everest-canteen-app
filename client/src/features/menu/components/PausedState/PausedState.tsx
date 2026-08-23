import strings from '../../../../constants/strings.json';
import { CenteredState } from '../CenteredState/CenteredState';

interface PausedStateProps {
  testID?: string;
}

/** Replaces the browsing area when the chef has paused the service. */
export function PausedState({
  testID = 'service-paused-state',
}: PausedStateProps) {
  return (
    <CenteredState
      emoji={strings.menu.emptyCategoryEmoji}
      message={strings.menu.servicePausedMessage}
      testID={testID}
    />
  );
}
