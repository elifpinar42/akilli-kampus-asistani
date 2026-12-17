import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

/**
 * PDF ders notları: seçme, doğrulama, cihaza kaydetme ve dış uygulamada açma.
 *
 * Önemli: Expo Go'da PDF'i uygulamanın İÇİNDE çizen bir bileşen yok (belgelerde yok;
 * react-native-pdf gibi paketler özel geliştirme derlemesi ister). Bu yüzden "Aç" düğmesi
 * dosyayı telefondaki PDF okuyucuda (veya paylaşım menüsünde) açar.
 */

/** En büyük dosya boyutu (baytlar). Sınırlar ileride değiştirilebilir. */
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
/** En fazla sayfa sayısı (sayfa sayısı okunabildiğinde uygulanır). */
export const MAX_PDF_PAGES = 50;

export const pdfSupported = Platform.OS !== 'web';

export type PickedPdf = {
  title: string;
  storedName: string;
  sizeBytes: number;
  pageCount: number | null;
};

export class PdfError extends Error {}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/**
 * PDF baytlarından sayfa sayısını tahmin eder.
 * Sayfa nesnelerini ("/Type /Page") sayar; bulunamazsa "/Count" değerinin en büyüğüne bakar.
 * Sıkıştırılmış nesne akışı kullanan PDF'lerde okunamayabilir → null döner.
 */
export function countPdfPages(bytes: Uint8Array): number | null {
  let text = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    text += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }

  const pageMatches = text.match(/\/Type\s*\/Page(?![A-Za-z])/g);
  if (pageMatches && pageMatches.length > 0) return pageMatches.length;

  let best = 0;
  for (const match of text.matchAll(/\/Count\s+(\d+)/g)) {
    best = Math.max(best, Number(match[1]));
  }
  return best > 0 ? best : null;
}

function notesDirectory(): Directory {
  const dir = new Directory(Paths.document, 'notlar');
  if (!dir.exists) {
    dir.create();
  }
  return dir;
}

function safeBaseName(name: string): string {
  const base = name.replace(/\.pdf$/i, '').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 40);
  return base || 'not';
}

/**
 * Kullanıcıya PDF seçtirir, boyut/sayfa sınırlarını doğrular ve dosyayı uygulama
 * klasörüne kopyalar. İptal edilirse null döner; sınır aşılırsa PdfError fırlatır.
 */
export async function pickAndStorePdf(): Promise<PickedPdf | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/pdf',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || result.assets.length === 0) return null;

  const asset = result.assets[0];
  const source = new File(asset.uri);
  const size = asset.size ?? source.size;

  if (!/\.pdf$/i.test(asset.name) && asset.mimeType !== 'application/pdf') {
    throw new PdfError('Yalnızca PDF dosyaları eklenebilir.');
  }
  if (size > MAX_PDF_BYTES) {
    throw new PdfError(
      `Dosya çok büyük (${formatBytes(size)}). En fazla ${formatBytes(MAX_PDF_BYTES)} olabilir.`
    );
  }

  const pageCount = countPdfPages(await source.bytes());
  if (pageCount !== null && pageCount > MAX_PDF_PAGES) {
    throw new PdfError(`PDF ${pageCount} sayfa. En fazla ${MAX_PDF_PAGES} sayfa eklenebilir.`);
  }

  const storedName = `${Date.now()}-${safeBaseName(asset.name)}.pdf`;
  await source.copy(new File(notesDirectory(), storedName));

  return {
    title: asset.name.replace(/\.pdf$/i, ''),
    storedName,
    sizeBytes: size,
    pageCount,
  };
}

/** Kayıtlı bir PDF notunun dosya nesnesi (okuma/özetleme için). */
export function notesDirectoryFile(storedName: string): File {
  return new File(notesDirectory(), storedName);
}

/** Kayıtlı PDF'i telefondaki PDF okuyucuda açar; olmazsa paylaşım menüsünü gösterir. */
export async function openStoredPdf(storedName: string, title: string): Promise<void> {
  const file = new File(notesDirectory(), storedName);
  if (!file.exists) {
    throw new PdfError('Dosya bulunamadı. Silinmiş olabilir.');
  }
  try {
    await file.preview({ title });
    return;
  } catch {
    // Önizleme yoksa paylaşım menüsüne düş.
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: title });
    return;
  }
  throw new PdfError('Bu cihazda PDF açılamadı.');
}

/** Kayıtlı PDF dosyasını cihazdan siler (yoksa sessizce geçer). */
export function deleteStoredPdf(storedName: string): void {
  const file = new File(notesDirectory(), storedName);
  if (file.exists) {
    file.delete();
  }
}
