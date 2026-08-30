import { StyleSheet } from 'react-native';

export const createStyles = () =>
  StyleSheet.create({
    fill: {
      width: '100%',
      height: '100%',
    },
    hidden: {
      opacity: 0,
    },
    dimmed: {
      opacity: 0.55,
    },
  });
