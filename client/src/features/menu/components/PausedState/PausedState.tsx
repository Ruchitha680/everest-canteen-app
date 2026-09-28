import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { CenteredState } from '../CenteredState/CenteredState';

interface PausedStateProps {
  testID?: string;
}

export function PausedState({
  testID = 'service-paused-state',
}: PausedStateProps) {
  const theme = useTheme();
  return (
    <CenteredState
      emoji={strings.menu.emptyCategoryEmoji}
      message={strings.menu.servicePausedMessage}
      messageColor={theme.colors.delete}
      messageStyle={{ fontSize: theme.typography.size.sm }}
      testID={testID}
    />
  );
}
