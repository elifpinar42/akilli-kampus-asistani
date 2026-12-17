import { StyleSheet } from 'react-native';

import { Spacing } from '@/constants/theme';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
};

/** Her ekranın üstünde kullanılan ortak başlık bloğu. */
export function ScreenHeader({ title, subtitle }: ScreenHeaderProps) {
  return (
    <ThemedView type="background" style={styles.container}>
      <ThemedText type="subtitle" allowFontScaling>
        {title}
      </ThemedText>
      {subtitle ? (
        <ThemedText type="small" themeColor="textSecondary">
          {subtitle}
        </ThemedText>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
    paddingTop: Spacing.two,
  },
});
