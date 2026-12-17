# PROJE DURUMU — Akıllı Kampüs Asistanı

Bu dosya geliştirme aşamalarının durumunu izler. Yeni bir oturumda
kaldığı yerden devam etmek için önce bu dosyayı oku.

## Teknoloji

- Expo SDK 58, React Native 0.88, TypeScript, Expo Router (native-tabs)
- Veritabanı: `expo-sqlite` (SQLiteProvider + `kampus.db`, sürümlü migration)
- Hedef: Expo Go ile Android (web de çalışır — metro.config.js'de wasm desteği var)

## Mimari (özet)

```
src/
  app/                 # Ekranlar (index, dersler, takvim, asistan, profil)
  components/          # Ortak UI (Screen, ThemedText/View, Button, TextField,
                       #   TimeField, CourseCard, CourseFormModal, EmptyState...)
  constants/           # theme.ts (renk/boşluk sistemi), dates.ts (Türkçe tarih)
  db/                  # migrations.ts (şema), courses.ts (ders repository)
  lib/                 # time.ts ("HH:MM" yardımcıları, çakışma testi)
  providers/           # courses-provider.tsx (paylaşımlı ders verisi + CRUD)
  hooks/               # use-theme, use-color-scheme
```

- Gün indeksi: 0 = Pazartesi ... 6 = Pazar (tüm sistemde tutarlı)
- Saat biçimi: "HH:MM" (dize karşılaştırması kronolojiktir)
- Veri akışı: ekranlar → useCourses() → provider → db katmanı → SQLite

## Aşama durumu

| # | Aşama | Durum |
|---|-------|-------|
| 1 | Proje altyapısı, klasör yapısı | ✅ Bitti |
| 2 | Ana sayfa + 5 sekmeli navigasyon | ✅ Bitti |
| 3 | Ders ekleme + haftalık ders programı | ✅ Bitti |
| 4 | Takvim sistemi (ay görünümü) | ✅ Bitti (dersler; ödev/sınav Aşama 5'te eklenecek) |
| 5 | Ödev ve sınav takibi | ✅ Bitti (takvim ve ana sayfaya bağlı) |
| 6 | Bildirim sistemi (Expo Go kısıtlarına dikkat) | ✅ Kod bitti, telefonda test EDİLMEDİ |
| 7 | PDF yükleme ve görüntüleme | ✅ Kod bitti, telefonda test EDİLMEDİ (uygulama içi çizim yok, dış PDF okuyucuda açar) |
| 8-11 | Backend (Supabase + Gemini), hesap, YZ sohbet, PDF/fotoğraf, doğal dil kayıt | 🟡 Kod yazıldı; Supabase projesi + Gemini anahtarı kullanıcıdan bekleniyor, UÇTAN UCA TEST EDİLMEDİ (bkz. KURULUM-BACKEND.md) |
| 9 | PDF özetleme + fotoğraf analizi (limitler) | ⬜ |
| 10 | Doğal dille kayıt oluşturma (onaylı) | ⬜ |
| 11 | Kullanıcı hesabı ve güvenli veri yönetimi | ⬜ |
| 12 | Testler ve son düzenlemeler | ⬜ |

## Aşama 3'te yapılanlar (tamamlandı)

- SQLite veri katmanı: `src/db/migrations.ts` (v1: courses tablosu),
  `src/db/courses.ts` (CRUD + çakışma sorgusu, parametreli sorgular)
- `CoursesProvider`: tüm ekranlarda paylaşımlı ders durumu
- Ders Programı ekranı: seçilebilir haftalık gün şeridi (ders sayıları),
  güne göre sıralı ders listesi, ekleme/düzenleme (modal form), silme (onaylı)
- Çakışma uyarısı: kaydederken Alert ile uyarı (yine de kaydetme seçeneği),
  listede çakışan derslerde "⚠ Çakışıyor" etiketi
- Ana sayfa "Bugünkü Dersler" bölümü gerçek veriye bağlandı
- Ortak bileşenler: Button, TextField, TimeField (saat adımlayıcı), CourseCard
- metro.config.js: web'de expo-sqlite (wasm + COOP/COEP) desteği

## Doğrulama komutları

```bash
npx tsc --noEmit   # tip kontrolü
npx expo lint      # lint
npx expo start     # Expo Go ile test
```

## Önemli kararlar / notlar

- Navigasyon: Android alt menüsü en fazla 5 öğe taşır. Sekmeler `src/app/(tabs)/`
  içinde: Ana Sayfa, Ders Programı, Takvim, Ödev & Sınav, YZ Asistan. Profil
  `src/app/profil.tsx` (ayrı sayfa, Ana Sayfa'daki düğmeyle açılır).
- Veritabanı v2: `tasks` tablosu (kind = assignment | exam; tarih "YYYY-MM-DD", saat "HH:MM").
- UYARI (OneDrive): Dosya taşıyınca bulut yer tutucusu (ReparsePoint) kalırsa Metro dosyayı
  görmez ("Unable to resolve module"). Taşınan dosyayı gerçek dosya olarak yeniden yaz.
- Bildirimler: `expo-notifications` yerel bildirim (Expo SDK 58 belgesine göre Expo Go Android'de
  yerel bildirim çalışır, uzaktan push çalışmaz). Plan: `src/lib/notifications.ts`
  (planNotifications), `NotificationSync` her veri/ayar değişiminde yeniden zamanlar.
  Tercihler `settings` tablosunda (DB v3), arayüz Profil sayfasında.
- Bundle kontrolü: Android paketini manifest URL'sinden (`transform.routerRoot=src/app`) iste;
  düz `entry.bundle?platform=android` uygulama kodunu İÇERMEZ, yanıltıcı 200 döner.
- Tarih seçimi: ek paket olmadan DateField (gün/ay/yıl adımlayıcı) kullanılır.

- YZ aşamalarında (8-10) backend gerekli: API anahtarı mobilde tutulmaz.
  Kullanıcı bazlı günlük limitler (sohbet 20, PDF 3, fotoğraf 5) backend'de
  uygulanacak. Backend seçimi ve servisi (ücretsiz alternatifler önce) için
  kullanıcıdan onay alınacak.
- Bildirim aşamasında: Expo Go'da push/local bildirim sınırları kontrol
  edilecek (expo-notifications'ın Expo Go'daki durumu SDK 58 için doğrulanacak).
- Mevcut dosyalar kullanıcı izni olmadan silinmez/üzerine yazılmaz.
