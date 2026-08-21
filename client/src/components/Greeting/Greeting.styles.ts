import { StyleSheet } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.m,
  },
  greeting: {
    fontFamily: typography.family.semibold,
    fontSize: typography.size.lg,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: typography.family.regular,
    fontSize: typography.size.md,
    color: colors.textPrimary,
    textAlign: 'center',
    marginTop: spacing.s,
  },
});
