import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { useAuth } from '@/providers/auth-provider';
import { NotificationSettings } from '@/components/notification-settings';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Aşama 1: Profil ekranı iskeleti.
 * Aşama 11'de kullanıcı kaydı/girişi (Supabase Auth) ve ayarlar aktif olacak;
 * o aşamada gerçek kullanıcı bilgisi burada görünecek.
 */
export default function ProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { configured, session, email, signOut } = useAuth();

  return (
    <Screen>
      <ScreenHeader title="Profil" subtitle="Hesabın ve ayarların" />

      <ThemedView type="card" style={styles.profileCard}>
        <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
          <ThemedText type="smallBold" themeColor="primary">
            {email ? email[0].toUpperCase() : '?'}
          </ThemedText>
        </View>
        <View style={styles.profileInfo}>
          <ThemedText type="smallBold" themeColor="text">
            {email ?? 'Misafir kullanıcı'}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {!configured
              ? 'Hesap sistemi henüz ayarlanmadı'
              : session
                ? 'Giriş yapıldı'
                : 'Giriş yapılmadı'}
          </ThemedText>
        </View>
      </ThemedView>

      {configured ? (
        session ? (
          <Button title="Çıkış Yap" variant="secondary" onPress={() => void signOut()} />
        ) : (
          <Button title="Giriş Yap / Kayıt Ol" onPress={() => router.push('/giris')} />
        )
      ) : null}

      <NotificationSettings />
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    borderRadius: Radius.medium,
    padding: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: Radius.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    gap: Spacing.one,
    flex: 1,
  },
  settingsCard: {
    borderRadius: Radius.medium,
    padding: Spacing.three,
    gap: Spacing.two,
  },
});
