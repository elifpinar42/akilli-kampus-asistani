import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { createNote, deleteNoteRow, listNotes, type Note } from '@/db/notes';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  MAX_PDF_BYTES,
  MAX_PDF_PAGES,
  PdfError,
  deleteStoredPdf,
  formatBytes,
  openStoredPdf,
  pdfSupported,
  pickAndStorePdf,
} from '@/lib/pdf';

/**
 * PDF Notlarım: PDF seçip cihaza kaydetme, listeleme, açma ve silme.
 * Sınırlar: dosya boyutu ve sayfa sayısı (lib/pdf.ts içinde değiştirilebilir).
 * Yapay zekâ ile özetleme backend hazır olunca (Aşama 9) eklenecek.
 */
export default function NotesScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setNotes(await listNotes(db));
    } catch {
      setMessage('Notlar yüklenirken bir sorun oluştu.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useEffect(() => {
    const timer = setTimeout(() => void reload(), 0);
    return () => clearTimeout(timer);
  }, [reload]);

  async function addPdf() {
    setMessage(null);
    setBusy(true);
    try {
      const picked = await pickAndStorePdf();
      if (picked) {
        try {
          await createNote(db, picked);
        } catch (error) {
          // Kayıt yazılamazsa yetim dosya kalmasın.
          deleteStoredPdf(picked.storedName);
          throw error;
        }
        await reload();
      }
    } catch (error) {
      setMessage(error instanceof PdfError ? error.message : 'PDF eklenemedi. Lütfen tekrar dene.');
    } finally {
      setBusy(false);
    }
  }

  async function open(note: Note) {
    setMessage(null);
    try {
      await openStoredPdf(note.storedName, note.title);
    } catch (error) {
      setMessage(error instanceof PdfError ? error.message : 'PDF açılamadı.');
    }
  }

  function confirmDelete(note: Note) {
    Alert.alert('Notu sil', `"${note.title}" cihazdan silinecek. Bu işlem geri alınamaz.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            deleteStoredPdf(note.storedName);
            await deleteNoteRow(db, note.id);
            await reload();
          } catch {
            setMessage('Not silinemedi.');
          }
        },
      },
    ]);
  }

  return (
    <Screen>
      <ScreenHeader title="PDF Notlarım" subtitle="Ders notlarını cihazına kaydet" />

      {!pdfSupported ? (
        <EmptyState
          message="PDF ekleme web sürümünde desteklenmez."
          hint="Telefonda Expo Go ile aç."
        />
      ) : (
        <Button title="+ PDF Ekle" onPress={addPdf} loading={busy} />
      )}

      <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
        Sınırlar: en fazla {formatBytes(MAX_PDF_BYTES)} ve {MAX_PDF_PAGES} sayfa. Dosyalar yalnızca
        bu telefonda saklanır.
      </ThemedText>

      {message ? (
        <ThemedView type="dangerSoft" style={styles.messageBox}>
          <ThemedText type="small" themeColor="danger">
            {message}
          </ThemedText>
        </ThemedView>
      ) : null}

      {!loading && notes.length === 0 ? (
        <EmptyState message="Henüz PDF eklemedin." hint="“+ PDF Ekle” ile ders notlarını ekleyebilirsin." />
      ) : null}

      {notes.map((note) => (
        <ThemedView key={note.id} type="card" style={[styles.card, { borderColor: theme.border }]}>
          <ThemedText type="default" themeColor="text">
            📄 {note.title}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {formatBytes(note.sizeBytes)} ·{' '}
            {note.pageCount !== null ? `${note.pageCount} sayfa` : 'sayfa sayısı okunamadı'}
          </ThemedText>
          <View style={styles.actions}>
            <Button title="Aç" variant="secondary" onPress={() => void open(note)} style={styles.actionButton} />
            <Button title="Sil" variant="danger" onPress={() => confirmDelete(note)} style={styles.actionButton} />
          </View>
        </ThemedView>
      ))}

      <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
        “Aç”, PDF’i telefondaki PDF okuyucuda açar (Expo Go uygulama içinde PDF çizemez). Yapay zekâ
        ile özetlemek için YZ Asistan sekmesinde giriş yapıp kayıtlı bir not seç.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: {
    fontSize: 12,
    lineHeight: 18,
  },
  messageBox: {
    borderRadius: Radius.medium,
    padding: Spacing.three,
  },
  card: {
    borderRadius: Radius.medium,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  actionButton: {
    flex: 1,
    minHeight: 40,
  },
});
