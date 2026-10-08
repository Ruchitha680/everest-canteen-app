import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (_theme: Theme) =>
  StyleSheet.create({
    processingContainer: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    processingMessage: {
      marginTop: 16,
      textAlign: 'center',
    },
    errorMessage: {
      textAlign: 'center',
      marginBottom: 16,
    },
  });
