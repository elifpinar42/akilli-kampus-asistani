import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { migrateDbIfNeeded } from '@/db/migrations';
import { CoursesProvider } from '@/providers/courses-provider';
import { NotificationSync } from '@/components/notification-sync';
import { AuthProvider } from '@/providers/auth-provider';
import { SettingsProvider } from '@/providers/settings-provider';
import { TasksProvider } from '@/providers/tasks-provider';

SplashScreen.preventAutoHideAsync();

/**
 * Kök düzen: tema + SQLite veritabanı + paylaşılan ders verisi sağlayıcısı.
 * Veritabanı adı: kampus.db (migrations.ts içindeki şemayla yönetilir).
 */
export default function TabLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <SQLiteProvider databaseName="kampus.db" onInit={migrateDbIfNeeded}>
        <CoursesProvider>
          <TasksProvider>
            <SettingsProvider>
              <AuthProvider>
                <NotificationSync />
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="profil" options={{ headerShown: true, title: 'Profil' }} />
                  <Stack.Screen name="notlar" options={{ headerShown: true, title: 'PDF Notlarım' }} />
                  <Stack.Screen name="giris" options={{ headerShown: true, title: 'Hesap' }} />
                </Stack>
              </AuthProvider>
            </SettingsProvider>
          </TasksProvider>
        </CoursesProvider>
      </SQLiteProvider>
    </ThemeProvider>
  );
}
