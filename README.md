# Akıllı Kampüs Asistanı

Üniversite öğrencileri için ders programı, ödev/sınav takibi, takvim, bildirim, PDF notları ve yapay zekâ asistanı sunan mobil uygulama. React Native + Expo (SDK 58) + TypeScript + Expo Router. Birincil hedef: Android + Expo Go.

## Özellikler

- **Ana Sayfa:** Bugünün dersleri ve yaklaşan ödev/sınavlar.
- **Ders Programı:** Ders ekleme / düzenleme / silme, gün ve saat çakışması uyarısı.
- **Takvim:** Aylık görünüm; ders günleri ve ödev/sınav tarihleri işaretli, güne dokununca liste.
- **Ödev & Sınav:** Ekleme, düzenleme, tamamlandı işaretleme, kalan süre gösterimi.
- **Bildirimler:** Ders, ödev ve sınav için yerel hatırlatmalar; süreler Profil'den ayarlanır.
- **PDF Notlarım:** PDF seçip cihaza kaydetme (en fazla 10 MB), listeden açma.
- **YZ Asistan (Google Gemini):**
  - Sohbet
  - Kayıtlı PDF notunu özetleme
  - Fotoğraf analizi
  - Doğal dille kayıt (örn. "yarın saat 10'da matematik dersim var"). Kayıt, **kullanıcı onayı olmadan eklenmez**.
- **Hesap:** E-posta + şifre ile kayıt/giriş (Supabase Auth).

## Ekran görüntüleri

Aşağıdaki görüntüler **gerçek bir Android telefonda, Expo Go ile** alındı (19 Aralık 2026). Bu bir ekran kaydı değil, görüntülerden oluşturulmuş bir slayt animasyonudur: [demo/demo.gif](demo/demo.gif).

![Demo](demo/demo.gif)

| Ana Sayfa | Ders Programı | Takvim |
| --- | --- | --- |
| ![Ana Sayfa](demo/02-ana-sayfa.jpg) | ![Ders Programı](demo/01-ders-programi.jpg) | ![Takvim](demo/03-takvim.jpg) |

| Ödevler | Sınavlar | YZ Asistan |
| --- | --- | --- |
| ![Ödevler](demo/04-odevler.jpg) | ![Sınavlar](demo/05-sinavlar.jpg) | ![YZ sohbet](demo/06-yz-asistan-sohbet.jpg) |

YZ Asistan'da doğal dille kayıt: eksik bilgiyi sorar, sonra **onay kartı** gösterir. Kayıt ancak "Onayla"ya basınca eklenir.

![Onay kartı](demo/07-yz-asistan-onay-karti.jpg)

Bu görüntülerde **gösterilmeyenler** (telefonda ayrıca denenmeli): bildirimlerin gelmesi, PDF ekleme/açma, PDF özeti ve fotoğraf analizi.

## Kurulum

Gereksinimler: Node.js 20+ ve telefonda Expo Go.

```bash
npm install
npx expo start
```

Terminaldeki QR kodu Expo Go ile okut. Telefon ve bilgisayar aynı Wi-Fi'de olmalı. Farklı ağdaysa:

```bash
npx expo start --tunnel ngrok
```

## Sunucu ayarları (yalnızca hesap ve YZ özellikleri için)

Ders, ödev, sınav, takvim, bildirim ve PDF notları **sunucu olmadan** çalışır. Hesap ve YZ asistanı için bir Supabase projesi gerekir.

1. `.env.example` dosyasını `.env.local` olarak kopyala ve kendi Supabase proje adresini ve **publishable** anahtarını yaz.
2. `supabase/migrations/` altındaki SQL'i çalıştır, `supabase/functions/ai` fonksiyonunu yayınla.
3. Gemini anahtarını Supabase → Edge Functions → Secrets bölümüne `GEMINI_API_KEY` adıyla ekle.

Ayrıntılı adımlar: [KURULUM-BACKEND.md](KURULUM-BACKEND.md). `.env.local` yoksa uygulama çalışmaya devam eder; YZ ekranı "sunucu henüz ayarlanmadı" der.

## Komutlar

```bash
npx expo start          # geliştirme sunucusu
npx tsc --noEmit        # tip denetimi
npx expo lint           # lint
```

## Mimari

- `src/app/` Expo Router ekranları; `(tabs)/` alt sekmeler.
- `src/db/` SQLite (expo-sqlite) veri katmanı ve sürümlü şema geçişleri.
- `src/providers/` ders, ödev, ayar ve oturum durumu.
- `src/lib/` bildirim planlama, takvim, PDF, Supabase istemcisi ve YZ çağrıları.
- `supabase/` veritabanı şeması ve `ai` Edge Function'ı (Deno).

## Gizlilik ve güvenlik

- **Gemini anahtarı uygulamada yoktur.** Yalnızca Supabase sunucu tarafında saklanır; uygulama yalnızca herkese açık proje adresi ve publishable anahtarı bilir.
- **Günlük YZ limitleri sunucuda uygulanır** (sohbet 20, PDF özeti 3, fotoğraf 5) ve veritabanında değiştirilebilir. Limit, Gemini çağrılmadan önce düşülür.
- Tablolarda satır düzeyi güvenlik (RLS) açıktır; limit işlevlerini yalnızca sunucu rolü çalıştırabilir.
- YZ'ye soru, seçilen PDF/fotoğraf ve ders/ödev özeti gönderilir. Bu veriler Google Gemini'ye iletilir.

## Bilinen kısıtlar

- Ders, ödev ve sınav verisi **cihazda** saklanır. Aynı telefonda iki hesap açılırsa yerel veriyi paylaşırlar; kullanıcıya özel yerel veri ayrımı yoktur.
- Expo Go'da PDF uygulama içinde gösterilemez; "Aç" harici okuyucuyu açar.
- PDF sayfa sınırı (50) bazı PDF'lerde cihazda okunamaz; sınır sunucuda da uygulanmalıdır.
- Expo Go'da uzaktan (push) bildirim çalışmaz; yalnızca yerel hatırlatmalar kullanılır. Bildirim zamanları yaklaşıktır.
- Gemini ücretsiz kotası dolarsa asistan hata verir. Supabase ücretsiz projeleri uzun süre kullanılmazsa duraklatılabilir.
- iOS'ta test edilmedi.
- Uygulama Expo Go ile geliştirici bilgisayarındaki sunucu üzerinden açılır; kalıcı bir yayın yoktur.
