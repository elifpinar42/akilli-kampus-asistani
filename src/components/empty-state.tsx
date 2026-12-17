import { StyleSheet } from 'react-native';

import { Radius, Spacing, ThemeColor } from '@/constants/theme';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';
import { useTheme } from '@/hooks/use-theme';

type EmptyStateProps = {
  message: string;
  hint?: string;
  /** Kartın vurgu rengi (tema anahtarı). */
  themeColor?: ThemeColor;
};

/** Boş veri durumları için tutarlı, sade kart görünümü. */
export function EmptyState({ message, hint, themeColor = 'backgroundElement' }: EmptyStateProps) {
  const theme = useTheme();

  return (
    <ThemedView type={themeColor} style={[styles.card, { borderColor: theme.border }]}>
      <ThemedText type="small" themeColor="textSecondary">
        {message}
      </ThemedText>
      {hint ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
          {hint}
        </ThemedText>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.medium,
    padding: Spacing.three,
    gap: Spacing.one,
    borderStyle: 'dashed',
    borderWidth: 1,
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
  },
});
