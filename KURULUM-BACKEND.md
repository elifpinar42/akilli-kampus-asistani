# Backend Kurulumu (Supabase + Gemini)

Bu adımları **sen** yapacaksın: hesap açmak ve anahtar üretmek senin işin, ben yapamam.
Hepsi ücretsiz katmanda yapılabilir; kredi kartı gerekmez (Supabase ve Google AI Studio ücretsiz planı).
**Gemini anahtarını ve Supabase `service_role`/secret anahtarını kimseye yapıştırma, sohbete yazma, `.env.local`'a koyma.**

## Mimari (kısaca)

```
Telefon (Expo Go)  ──giriş + istek──▶  Supabase Edge Function "ai"  ──▶  Gemini API
   │                                        │  GEMINI_API_KEY burada (secret)
   │                                        │  günlük limit burada kontrol edilir
   └─ ders/ödev/sınav/PDF: telefonda        └─ ai_usage / ai_limits tabloları (RLS açık)
```

- Uygulamada yalnızca proje adresi ve **publishable** anahtar var (gizli değildir).
- Limitler (sohbet 20, PDF 3, fotoğraf 5) **sunucuda** uygulanır; uygulamayı kurcalamak işe yaramaz.
- Ders, ödev, sınav ve PDF'ler **sadece telefonda** durur; sunucuya yalnızca yapay zekâya sorduğun an
  gerekli kısa özet/dosya gönderilir ve saklanmaz.

## 1) Supabase projesi

1. https://supabase.com adresinde hesap aç ve **New project** de (ad: `akilli-kampus`, bölge: sana yakın, örn. Frankfurt).
2. Proje açılınca **Project Settings → API** sayfasından iki değeri al:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **Publishable key** (`sb_publishable_...`) — "secret" olanı DEĞİL.
3. Proje klasöründeki `.env.example` dosyasını **`.env.local`** adıyla kopyala ve iki değeri yaz.
4. **Authentication → Sign In / Providers → Email**: gösterim için **"Confirm email"** seçeneğini kapatırsan
   kayıt olur olmaz giriş yapılır. Açık bırakırsan her kayıtta onay e-postası gider (ücretsiz planda saatlik
   e-posta sınırı düşüktür).

## 2) Veritabanı (limit tabloları)

1. Supabase'de **SQL Editor → New query**.
2. `supabase/migrations/20261217000000_ai_limits.sql` dosyasının tamamını yapıştırıp **Run** de.
3. Limitleri değiştirmek istersen: **Table Editor → ai_limits** tablosunda `daily_limit` değerini düzenle.

## 3) Gemini API anahtarı

1. https://aistudio.google.com/apikey adresinde Google hesabınla **Create API key** de.
2. Anahtarı bir yere kopyala (bir sonraki adımda sadece Supabase'e gireceksin).
3. Ücretsiz katmanın günlük/dakikalık kotaları var ve **model adları sık değişir**. Kotanı
   https://aistudio.google.com/rate-limit adresinden gör. Ücretsiz katmanda gönderdiğin içeriğin
   Google tarafından ürün geliştirmede kullanılabileceği şartlarda yazar olabilir; bu yüzden
   uygulamayı başkaları kullanacaksa gizlilik şartlarını oku ve kullanıcıları uyar.

## 4) Edge Function'ı yayınla (bilgisayara ek program kurmadan)

1. Supabase'de **Edge Functions → Deploy a new function → Via Editor**.
2. Ad: `ai` (tam olarak böyle).
3. Editördeki kodun yerine `supabase/functions/ai/index.ts` dosyasının tamamını yapıştır, **Deploy** de.
4. **Edge Functions → Secrets** bölümünde şunu ekle:
   - `GEMINI_API_KEY` = (Gemini anahtarın)
   - İstersen `GEMINI_MODEL` = kullanmak istediğin model adı (boş bırakırsan koddaki varsayılan kullanılır;
     varsayılan model adı çalışmazsa AI Studio'daki güncel bir Flash model adını yaz).
5. Fonksiyonun **"Verify JWT"** ayarı açık kalsın (varsayılan).

## 5) Uygulamayı yeniden başlat

`.env.local` değiştiğinde Metro'yu yeniden başlat:

```powershell
npx expo start --clear
```

Telefonda Expo Go ile QR kodu okut. **Profil → Giriş Yap / Kayıt Ol** ile hesap oluştur, sonra
**YZ Asistan** sekmesinde dene.

## Sorun giderme

| Belirti | Olası neden |
|---|---|
| "Yapay zekâ sunucusu henüz ayarlanmadı" | `.env.local` yok/yanlış veya Metro yeniden başlatılmadı |
| "Bu özelliği kullanmak için giriş yapmalısın" | Giriş yapılmamış ya da oturum süresi dolmuş |
| "Yapay zekâ yanıt veremedi (hakkın düşmedi)" | Gemini anahtarı/model adı yanlış, ya da ücretsiz kota doldu. Supabase → Edge Functions → `ai` → Logs'a bak |
| "Sunucu ayarları eksik" | `GEMINI_API_KEY` secret'ı eklenmemiş |
| Limit hatası | Günlük hak doldu; ertesi gün (Türkiye saati) yenilenir |

## Henüz doğrulanmadı

Bu kod, gerçek bir Supabase projesi ve Gemini anahtarı olmadan **uçtan uca çalıştırılıp test edilmedi**.
Kurulumdan sonra ilk denemede çıkabilecek küçük uyumsuzluklar (model adı, Edge Function ortam değişkeni
adları) loglardan bakılarak düzeltilecek.
