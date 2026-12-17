import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/providers/auth-provider';

/** Giriş / kayıt ekranı (Supabase Auth). Şifre cihazda saklanmaz. */
export default function LoginScreen() {
  const router = useRouter();
  const { configured, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!configured) {
    return (
      <Screen>
        <ScreenHeader title="Hesap" subtitle="Giriş ve kayıt" />
        <EmptyState
          message="Hesap sistemi henüz ayarlanmadı."
          hint="Sunucu bağlantısı kurulunca giriş yapabileceksin (KURULUM-BACKEND.md)."
        />
      </Screen>
    );
  }

  async function submit() {
    setError(null);
    setInfo(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Geçerli bir e-posta adresi gir.');
      return;
    }
    if (password.length < 6) {
      setError('Şifre en az 6 karakter olmalı.');
      return;
    }
    setBusy(true);
    try {
      const result = mode === 'signin' ? await signIn(email, password) : await signUp(email, password);
      if (!result.ok) {
        setError(result.message);
      } else if (result.needsEmailConfirmation) {
        setInfo('Kayıt oluşturuldu. E-postana gelen onay bağlantısına dokun, sonra giriş yap.');
        setMode('signin');
      } else {
        router.back();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <ScreenHeader
        title={mode === 'signin' ? 'Giriş Yap' : 'Kayıt Ol'}
        subtitle="Yapay zekâ asistanını kullanmak için hesap gerekir"
      />

      <TextField
        label="E-posta"
        value={email}
        onChangeText={setEmail}
        placeholder="ornek@mail.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <TextField
        label="Şifre"
        value={password}
        onChangeText={setPassword}
        placeholder="En az 6 karakter"
        secureTextEntry
        autoCapitalize="none"
        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
        error={error}
      />

      {info ? (
        <ThemedText type="small" themeColor="success">
          {info}
        </ThemedText>
      ) : null}

      <Button title={mode === 'signin' ? 'Giriş Yap' : 'Kayıt Ol'} onPress={submit} loading={busy} />
      <Button
        title={mode === 'signin' ? 'Hesabın yok mu? Kayıt ol' : 'Zaten hesabın var mı? Giriş yap'}
        variant="secondary"
        onPress={() => {
          setMode(mode === 'signin' ? 'signup' : 'signin');
          setError(null);
          setInfo(null);
        }}
      />

      <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
        Ders, ödev ve sınav kayıtların bu telefonda saklanır. Hesap; yapay zekâ kullanımını ve günlük
        limitleri sana özel takip etmek için kullanılır.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: Spacing.two,
  },
});
