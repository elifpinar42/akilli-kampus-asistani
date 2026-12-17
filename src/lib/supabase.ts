import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

/**
 * Supabase istemcisi (hesap + yapay zekâ Edge Function çağrıları).
 *
 * Burada YALNIZCA herkese açık değerler bulunur: proje adresi ve "publishable" anahtar.
 * Bu anahtar tasarım gereği gizli değildir; veriyi koruyan şey sunucudaki RLS kurallarıdır.
 * Gemini API anahtarı ve service_role anahtarı ASLA uygulamaya konmaz.
 *
 * Değerler kök dizindeki `.env.local` dosyasından okunur (bkz. KURULUM-BACKEND.md).
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Backend ayarları yapılmış mı? Yapılmadıysa hesap/YZ özellikleri kapalı gösterilir. */
export const backendConfigured = Boolean(url && publishableKey);

export const supabase: SupabaseClient | null = backendConfigured
  ? createClient(url as string, publishableKey as string, {
      auth: {
        ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

// Uygulama ön plandayken oturum yenilemesini çalıştır, arka planda durdur (yalnızca bir kez kaydedilir).
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });
}
