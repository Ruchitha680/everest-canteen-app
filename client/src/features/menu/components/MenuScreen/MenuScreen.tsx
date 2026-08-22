import { ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import strings from '../../../../constants/strings.json';
import type { Role } from '../../../auth/types';
import { useTheme } from '../../../../theme/ThemeProvider';
import { MenuCard } from '../MenuCard/MenuCard';
import { createStyles } from './MenuScreen.styles';

function roleWord(role: Role): string {
  return role === 'user' ? 'User' : 'Chef';
}

export function MenuScreen({ role }: { role: Role }) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const word = roleWord(role);
  const cardTitles = strings.menu.cards[role];

  return (
    <View style={styles.screen}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.appName}>{strings.auth.appName}</Text>
        <Text style={styles.welcome}>
          {strings.menu.welcomeTemplate.replace('{role}', word)}
        </Text>
        <Text style={styles.heading}>
          {strings.menu.headingTemplate.replace('{role}', word)}
        </Text>
        <Text
          style={styles.roleLine}
        >{`${strings.menu.roleLabel} ${word}`}</Text>
        <View style={styles.cardList}>
          {cardTitles.map((title) => (
            <MenuCard key={title} title={title} />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
