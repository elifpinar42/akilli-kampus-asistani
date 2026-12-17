import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { listNotes, type Note } from '@/db/notes';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { AiError, askAi, buildContext, type ChatMessage, type Proposal } from '@/lib/ai';
import { notesDirectoryFile } from '@/lib/pdf';
import { validateProposal } from '@/lib/proposal';
import { useAuth } from '@/providers/auth-provider';
import { useCourses } from '@/providers/courses-provider';
import { useTasks } from '@/providers/tasks-provider';

type Bubble = { id: number; role: 'user' | 'model' | 'system'; text: string };

/**
 * YZ Asistan: sohbet, PDF özetleme, fotoğraf analizi ve doğal dille kayıt oluşturma.
 * Tüm yapay zekâ işleri sunucudaki Edge Function üzerinden yapılır (anahtar uygulamada yok).
 * Kayıt önerileri kullanıcı "Onayla" demeden ASLA kaydedilmez.
 */
export default function AssistantScreen() {
  const router = useRouter();
  const theme = useTheme();
  const db = useSQLiteContext();
  const { configured, loading: authLoading, session } = useAuth();
  const { courses, addCourse } = useCourses();
  const { tasks, addTask } = useTasks();

  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [usageText, setUsageText] = useState<string | null>(null);
  const [pending, setPending] = useState<{ proposal: Proposal; summary: string } | null>(null);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const nextId = useRef(1);
  const history = useRef<ChatMessage[]>([]);

  useEffect(() => {
    // Giriş sonrası PDF listesi için notlar bir kez okunur.
    if (notes === null && session) {
      listNotes(db)
        .then(setNotes)
        .catch(() => setNotes([]));
    }
  }, [db, notes, session]);

  function push(role: Bubble['role'], text: string) {
    setBubbles((current) => [...current, { id: nextId.current++, role, text }]);
  }

  function handleError(error: unknown) {
    const message =
      error instanceof AiError ? error.message : 'Bir sorun oluştu. Lütfen tekrar dene.';
    push('system', `⚠️ ${message}`);
  }

  function handleResult(result: Awaited<ReturnType<typeof askAi>>, kind: string) {
    push('model', result.reply);
    if (result.usage) {
      setUsageText(`Bugünkü ${kind} hakkı: ${result.usage.used}/${result.usage.limit} kullanıldı`);
    }
    if (result.proposal) {
      const checked = validateProposal(result.proposal);
      if (checked.ok) {
        setPending({ proposal: result.proposal, summary: checked.summary });
      } else {
        push('system', `⚠️ Kayıt oluşturulamadı: ${checked.message}`);
      }
    }
  }

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setPending(null);
    push('user', text);
    history.current = [...history.current, { role: 'user', text }];
    setBusy(true);
    try {
      const result = await askAi({
        kind: 'chat',
        messages: history.current,
        context: buildContext(courses, tasks),
      });
      history.current = [...history.current, { role: 'model', text: result.reply }];
      handleResult(result, 'sohbet');
    } catch (error) {
      history.current = history.current.slice(0, -1); // başarısız mesaj geçmişe girmesin
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  async function confirmPending() {
    if (!pending) return;
    const checked = validateProposal(pending.proposal);
    if (!checked.ok) {
      push('system', `⚠️ ${checked.message}`);
      setPending(null);
      return;
    }
    try {
      if (checked.kind === 'course') {
        await addCourse(checked.draft);
      } else {
        await addTask(checked.draft);
      }
      push('system', '✅ Kayıt eklendi. Takvim ve ilgili ekranlarda görebilirsin.');
      router.push(checked.kind === 'course' ? '/dersler' : '/takvim');
    } catch {
      push('system', '⚠️ Kayıt kaydedilemedi. Lütfen tekrar dene.');
    } finally {
      setPending(null);
    }
  }

  async function analyzePhoto() {
    if (busy) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      push('system', '⚠️ Fotoğraf seçmek için galeri izni gerekli. Telefon ayarlarından izin verebilirsin.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.5,
      base64: true,
    });
    if (picked.canceled || !picked.assets[0]?.base64) return;

    const asset = picked.assets[0];
    const question = input.trim() || 'Bu fotoğrafı analiz et ve açıkla.';
    setInput('');
    push('user', `📷 ${question}`);
    setBusy(true);
    try {
      const result = await askAi({
        kind: 'photo',
        messages: [{ role: 'user', text: question }],
        file: { mimeType: asset.mimeType ?? 'image/jpeg', base64: asset.base64 as string },
      });
      handleResult(result, 'fotoğraf');
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  async function summarizeNote(note: Note) {
    if (busy) return;
    push('user', `📄 "${note.title}" notunu özetle`);
    setBusy(true);
    try {
      const file: File = notesDirectoryFile(note.storedName);
      if (!file.exists) throw new AiError('missing', 'PDF dosyası bulunamadı.');
      const base64 = await file.base64();
      const result = await askAi({
        kind: 'pdf',
        messages: [{ role: 'user', text: `"${note.title}" ders notunu özetle.` }],
        file: { mimeType: 'application/pdf', base64 },
      });
      handleResult(result, 'PDF özetleme');
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  // --- Girişsiz / ayarsız durumlar ---
  if (!configured) {
    return (
      <Screen>
        <ScreenHeader title="YZ Asistan" subtitle="Akademik asistanın — sor, özetle, planla" />
        <EmptyState
          message="Yapay zekâ sunucusu henüz ayarlanmadı."
          hint="Supabase ve Gemini kurulumu tamamlanınca asistan burada çalışacak (KURULUM-BACKEND.md)."
        />
      </Screen>
    );
  }

  if (authLoading) {
    return (
      <Screen>
        <ScreenHeader title="YZ Asistan" subtitle="Yükleniyor…" />
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen>
        <ScreenHeader title="YZ Asistan" subtitle="Akademik asistanın — sor, özetle, planla" />
        <EmptyState
          message="Asistanı kullanmak için giriş yapmalısın."
          hint="Günlük kullanım limitleri hesabına özel takip edilir."
        />
        <Button title="Giriş Yap / Kayıt Ol" onPress={() => router.push('/giris')} />
      </Screen>
    );
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <ScreenHeader title="YZ Asistan" subtitle="Sor, özetle, programına doğal dille kayıt ekle" />

      {bubbles.length === 0 ? (
        <ThemedView type="card" style={[styles.hintCard, { borderColor: theme.border }]}>
          <ThemedText type="smallBold" themeColor="primary">
            Örnekler
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            • “Yarın saat 10’da matematik dersim var.”{'\n'}• “Pazartesi 14.00’e İngilizce sınavı ekle.”
            {'\n'}• “Bu haftaki ödevlerimi listele.”{'\n'}• “Türev nedir, basitçe anlat.”
          </ThemedText>
        </ThemedView>
      ) : null}

      {bubbles.map((bubble) => (
        <View
          key={bubble.id}
          style={[
            styles.bubble,
            bubble.role === 'user' ? styles.bubbleUser : styles.bubbleOther,
            {
              backgroundColor:
                bubble.role === 'user'
                  ? theme.primary
                  : bubble.role === 'system'
                    ? theme.warningSoft
                    : theme.card,
              borderColor: theme.border,
            },
          ]}>
          <ThemedText
            type="small"
            themeColor={bubble.role === 'user' ? 'onPrimary' : bubble.role === 'system' ? 'warning' : 'text'}
            selectable>
            {bubble.text}
          </ThemedText>
        </View>
      ))}

      {busy ? (
        <ThemedText type="small" themeColor="textSecondary">
          Asistan yazıyor…
        </ThemedText>
      ) : null}

      {pending ? (
        <ThemedView type="card" style={[styles.proposalCard, { borderColor: theme.primary }]}>
          <ThemedText type="smallBold" themeColor="primary">
            Bu kaydı ekleyeyim mi?
          </ThemedText>
          <ThemedText type="small" themeColor="text">
            {pending.summary}
          </ThemedText>
          <View style={styles.row}>
            <Button title="Onayla" onPress={confirmPending} style={styles.flex} />
            <Button
              title="Vazgeç"
              variant="secondary"
              onPress={() => {
                setPending(null);
                push('system', 'Kayıt eklenmedi.');
              }}
              style={styles.flex}
            />
          </View>
        </ThemedView>
      ) : null}

      <View style={styles.inputRow}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Mesajını yaz…"
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel="Mesaj"
          multiline
          maxLength={2000}
          style={[
            styles.input,
            { backgroundColor: theme.backgroundElement, color: theme.text, borderColor: theme.border },
          ]}
        />
      </View>
      <View style={styles.row}>
        <Button title="Gönder" onPress={send} loading={busy} disabled={!input.trim()} style={styles.flex} />
        <Button title="📷 Fotoğraf" variant="secondary" onPress={analyzePhoto} disabled={busy} style={styles.flex} />
      </View>

      <ThemedText type="smallBold" themeColor="text">
        PDF notunu özetle
      </ThemedText>
      {notes && notes.length > 0 ? (
        notes.slice(0, 5).map((note) => (
          <Pressable
            key={note.id}
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void summarizeNote(note)}
            style={({ pressed }) => [
              styles.noteRow,
              { backgroundColor: theme.card, borderColor: theme.border, opacity: busy || pressed ? 0.6 : 1 },
            ]}>
            <ThemedText type="small" themeColor="text">
              📄 {note.title}
            </ThemedText>
          </Pressable>
        ))
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Önce Ana Sayfa → PDF Notlarım’dan bir PDF ekle.
        </ThemedText>
      )}

      {usageText ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.footnote}>
          {usageText}
        </ThemedText>
      ) : null}
      <ThemedText type="small" themeColor="textSecondary" style={styles.footnote}>
        Günlük limitler: sohbet 20, PDF özeti 3, fotoğraf 5. Yapay zekâ hata yapabilir; önemli
        bilgileri kontrol et.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: Spacing.two },
  hintCard: {
    borderRadius: Radius.medium,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  bubble: {
    borderRadius: Radius.medium,
    borderWidth: 1,
    padding: Spacing.three,
    maxWidth: '90%',
  },
  bubbleUser: { alignSelf: 'flex-end' },
  bubbleOther: { alignSelf: 'flex-start' },
  proposalCard: {
    borderRadius: Radius.medium,
    borderWidth: 2,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  inputRow: { marginTop: Spacing.one },
  input: {
    borderRadius: Radius.small,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    fontSize: 16,
    minHeight: 48,
    maxHeight: 140,
  },
  noteRow: {
    borderRadius: Radius.small,
    borderWidth: 1,
    padding: Spacing.three,
  },
  footnote: {
    fontSize: 12,
    lineHeight: 18,
  },
});
