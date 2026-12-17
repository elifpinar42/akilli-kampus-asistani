import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { ThemedView } from './themed-view';

type ScreenProps = ScrollViewProps & {
  /** true ise içerik kaydırılabilir olur (varsayılan). */
  scroll?: boolean;
  /** Alt tarafta ek boşluk bırak (kaydırma çubuğu vs. için). */
  contentPaddingBottom?: number;
};

/**
 * Tüm ekranların ortak kabuğu:
 * - Üstte güvenli alan (çentik/durum çubuğu) payını uygular.
 * - Yatay ve dikey tutarlı boşluklar sağlar.
 * - Ekran arka planını tema rengiyle boyar.
 */
export function Screen({ scroll = true, contentPaddingBottom = 24, style, children, ...rest }: ScreenProps) {
  const insets = useSafeAreaInsets();

  const contentStyle = [styles.content, { bottom: contentPaddingBottom }, style];

  return (
    <ThemedView type="background" style={[styles.flex, { paddingTop: insets.top || 12 }]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={contentStyle}
          alwaysBounceVertical={false}
          showsVerticalScrollIndicator={false}
          {...(rest as ScrollViewProps)}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, contentStyle]}>{children}</View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
});

