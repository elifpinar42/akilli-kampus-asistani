import { NativeTabs } from 'expo-router/native-tabs';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

/**
 * Uygulamanın alt menüsü (5 sekme; Android alt menüsü en fazla 5 öğe taşır):
 * Ana Sayfa · Ders Programı · Takvim · Ödev & Sınav · YZ Asistan
 * Profil, Ana Sayfa'daki düğmeyle açılan ayrı bir sayfadır.
 */
export default function AppTabs() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundElement}
      tintColor={colors.primary}
      labelStyle={{ selected: { color: colors.primary } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon
          sf="house.fill"
          md={{ default: 'home', selected: 'home_filled' }}
        />
        <NativeTabs.Trigger.Label>Ana Sayfa</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="dersler">
        <NativeTabs.Trigger.Icon sf="book.closed.fill" md="menu_book" />
        <NativeTabs.Trigger.Label>Ders Programı</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="takvim">
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        <NativeTabs.Trigger.Label>Takvim</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="odevler">
        <NativeTabs.Trigger.Icon sf="checklist" md="assignment" />
        <NativeTabs.Trigger.Label>Ödev & Sınav</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="asistan">
        <NativeTabs.Trigger.Icon sf="sparkles" md="smart_toy" />
        <NativeTabs.Trigger.Label>YZ Asistan</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
