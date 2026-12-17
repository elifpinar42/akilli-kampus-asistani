// Akıllı Kampüs Asistanı - yapay zekâ Edge Function'ı (Supabase / Deno).
//
// Görevi:
//  1. Çağıranın giriş (JWT) bilgisini doğrular. Girişsiz istek reddedilir.
//  2. Günlük limiti SUNUCUDA kontrol eder (sohbet 20, PDF 3, fotoğraf 5; ai_limits tablosundan).
//  3. Gemini API'yi çağırır. GEMINI_API_KEY yalnızca burada, Supabase secret olarak durur.
//  4. Gemini başarısız olursa kullanıcının hakkını geri verir.
//
// Gerekli secret'lar (Dashboard > Edge Functions > Secrets):
//   GEMINI_API_KEY   (zorunlu)
//   GEMINI_MODEL     (isteğe bağlı; varsayılan aşağıda)
// SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY Supabase tarafından otomatik verilir.

import { createClient } from 'npm:@supabase/supabase-js@2';

type Kind = 'chat' | 'pdf' | 'photo';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const MAX_TEXT_CHARS = 2000;
const MAX_HISTORY = 10;
/** Base64 uzunluğu üst sınırları (~10 MB PDF, ~5 MB fotoğraf). */
const MAX_PDF_BASE64 = 14_000_000;
const MAX_IMAGE_BASE64 = 7_000_000;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function fail(status: number, code: string, message: string): Response {
  return json({ error: { code, message } }, status);
}

const SYSTEM_PROMPT = (nowText: string, context: string) => `Sen "Akıllı Kampüs Asistanı" adlı uygulamanın Türkçe konuşan yapay zekâ asistanısın.
Üniversite öğrencilerine ders çalışma, ders notlarını açıklama, ödev ve sınavlarla ilgili sorularda yardım edersin.
Kısa, net ve arkadaşça yaz. Bilmediğin şeyi uydurma.

Şu an: ${nowText}
Öğrencinin kayıtlı programı (özet):
${context || '(kayıt yok)'}

KAYIT OLUŞTURMA KURALLARI:
Öğrenci bir ders, ödev veya sınav eklemek istiyorsa (ör. "Yarın saat 10'da matematik dersim var",
"Cuma günü veri tabanı ödevimi bitirmem gerekiyor", "Pazartesi 14.00'e İngilizce sınavı ekle") bir "proposal" üret.
- Yalnızca ekleme isteklerinde proposal doldur; "yarınki derslerimi göster" gibi sorulara programdan cevap ver, proposal null olsun.
- Göreli tarihleri ("yarın", "cuma") yukarıdaki "Şu an" bilgisine göre YYYY-MM-DD olarak hesapla.
- Zorunlu bilgi eksik ya da belirsizse (saat, gün, tarih, ders adı) proposal'ı null bırak ve "reply" içinde kullanıcıya SORU sor. Asla tahmin edip uydurma.
- ders: title, day (0=Pazartesi ... 6=Pazar), startTime, endTime ("HH:MM"). Bitiş saati söylenmediyse sor.
- ödev: title, date, time (saat söylenmediyse "23:55" kullanabilirsin).
- sınav: title, date, time (saat zorunlu; söylenmediyse sor).
- courseName ve classroom isteğe bağlıdır.
- Kaydı sen oluşturmazsın; uygulama kullanıcıya özet gösterip onayını alır. "reply" içinde "Şu kaydı eklememi onaylıyor musun?" gibi kısa bir cümle yaz.

ÇIKTI: Yalnızca şu biçimde geçerli JSON döndür, başka metin ekleme:
{"reply": string, "proposal": null | {"type": "course"|"assignment"|"exam", "title": string, "courseName": string|null, "date": "YYYY-MM-DD"|null, "time": "HH:MM"|null, "day": 0-6|null, "startTime": "HH:MM"|null, "endTime": "HH:MM"|null, "classroom": string|null}}`;

type Message = { role: 'user' | 'model'; text: string };

async function callGemini(
  apiKey: string,
  model: string,
  systemText: string,
  contents: unknown[],
  wantJson: boolean,
): Promise<string> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 1500,
          ...(wantJson ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    },
  );

  if (!response.ok) {
    const detail = await response.text();
    console.error('Gemini hatası', response.status, detail.slice(0, 500));
    const error = new Error(`gemini_${response.status}`);
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((part: { text?: string }) => part.text ?? '')
    .join('')
    .trim();
  if (!text) throw new Error('gemini_empty');
  return text;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail(405, 'method_not_allowed', 'Yalnızca POST desteklenir.');

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const geminiKey = Deno.env.get('GEMINI_API_KEY');
  const model = Deno.env.get('GEMINI_MODEL') || DEFAULT_MODEL;
  if (!supabaseUrl || !anonKey || !serviceKey || !geminiKey) {
    console.error('Eksik ortam değişkeni');
    return fail(500, 'server_misconfigured', 'Sunucu ayarları eksik. Lütfen daha sonra tekrar dene.');
  }

  // 1) Kimlik doğrulama: kullanıcının kendi JWT'si ile.
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return fail(401, 'unauthorized', 'Bu özelliği kullanmak için giriş yapmalısın.');
  }
  const userId = userData.user.id;

  // 2) İstek doğrulama.
  let body: {
    kind?: Kind;
    messages?: Message[];
    now?: string;
    context?: string;
    file?: { mimeType?: string; base64?: string };
  };
  try {
    body = await req.json();
  } catch {
    return fail(400, 'bad_request', 'İstek okunamadı.');
  }

  const kind = body.kind;
  if (kind !== 'chat' && kind !== 'pdf' && kind !== 'photo') {
    return fail(400, 'bad_request', 'Geçersiz istek türü.');
  }

  const messages = (body.messages ?? [])
    .filter((m) => (m.role === 'user' || m.role === 'model') && typeof m.text === 'string')
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, text: m.text.slice(0, MAX_TEXT_CHARS) }));
  const last = messages[messages.length - 1];
  if (kind !== 'pdf' && (!last || last.role !== 'user' || !last.text.trim())) {
    return fail(400, 'bad_request', 'Mesaj boş olamaz.');
  }

  if (kind === 'pdf') {
    if (body.file?.mimeType !== 'application/pdf' || !body.file.base64) {
      return fail(400, 'bad_request', 'PDF dosyası bulunamadı.');
    }
    if (body.file.base64.length > MAX_PDF_BASE64) {
      return fail(413, 'file_too_large', 'PDF çok büyük. En fazla 10 MB olabilir.');
    }
  }
  if (kind === 'photo') {
    const type = body.file?.mimeType ?? '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(type) || !body.file?.base64) {
      return fail(400, 'bad_request', 'Fotoğraf bulunamadı veya biçimi desteklenmiyor (JPEG, PNG, WEBP).');
    }
    if (body.file.base64.length > MAX_IMAGE_BASE64) {
      return fail(413, 'file_too_large', 'Fotoğraf çok büyük. Daha küçük bir fotoğraf dene.');
    }
  }

  // 3) Limit: dosya doğrulandıktan sonra, Gemini'den ÖNCE sunucuda tüket.
  const admin = createClient(supabaseUrl, serviceKey);
  const { data: quota, error: quotaError } = await admin.rpc('consume_ai_quota', {
    p_user: userId,
    p_kind: kind,
  });
  const quotaRow = Array.isArray(quota) ? quota[0] : quota;
  if (quotaError || !quotaRow) {
    console.error('Limit kontrol hatası', quotaError);
    return fail(500, 'quota_error', 'Kullanım hakkı kontrol edilemedi. Lütfen tekrar dene.');
  }
  if (!quotaRow.allowed) {
    const names: Record<Kind, string> = { chat: 'sohbet', pdf: 'PDF özetleme', photo: 'fotoğraf analizi' };
    return json(
      {
        error: {
          code: 'quota_exceeded',
          message: `Bugünkü ${names[kind]} hakkın doldu (${quotaRow.daily_limit}/${quotaRow.daily_limit}). Yarın yeniden kullanabilirsin.`,
        },
        usage: { used: quotaRow.used, limit: quotaRow.daily_limit },
      },
      429,
    );
  }

  // 4) Gemini çağrısı.
  try {
    const nowText = body.now?.slice(0, 80) ?? new Date().toISOString();
    const context = (body.context ?? '').slice(0, 4000);

    let reply: string;
    let proposal: unknown = null;

    if (kind === 'chat') {
      const contents = messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] }));
      const raw = await callGemini(geminiKey, model, SYSTEM_PROMPT(nowText, context), contents, true);
      try {
        const parsed = JSON.parse(raw);
        reply = typeof parsed.reply === 'string' && parsed.reply ? parsed.reply : raw;
        proposal = parsed.proposal ?? null;
      } catch {
        reply = raw; // JSON değilse düz metin olarak göster.
      }
    } else if (kind === 'pdf') {
      const system =
        'Sen Türkçe konuşan bir ders asistanısın. Verilen ders notunu öğrenci için özetle. ' +
        'Çıktıyı şu başlıklarla ver: "Ana Fikir", "Önemli Başlıklar" (madde madde), "Anahtar Kavramlar", "Sınav İçin Hatırlanacaklar". Kısa ve net ol.';
      reply = await callGemini(
        geminiKey,
        model,
        system,
        [
          {
            role: 'user',
            parts: [
              { text: last?.text?.trim() || 'Bu ders notunu özetle.' },
              { inline_data: { mime_type: 'application/pdf', data: body.file!.base64 } },
            ],
          },
        ],
        false,
      );
    } else {
      const system =
        'Sen Türkçe konuşan bir ders asistanısın. Öğrencinin gönderdiği fotoğrafı (ders notu, soru, tahta, şema vb.) analiz et ve sorusunu yanıtla. Okuyamadığın yeri uydurma.';
      reply = await callGemini(
        geminiKey,
        model,
        system,
        [
          {
            role: 'user',
            parts: [
              { text: last.text },
              { inline_data: { mime_type: body.file!.mimeType, data: body.file!.base64 } },
            ],
          },
        ],
        false,
      );
    }

    return json({ reply, proposal, usage: { used: quotaRow.used, limit: quotaRow.daily_limit } });
  } catch (error) {
    // Başarısız çağrıda hak iade edilir.
    await admin.rpc('refund_ai_quota', { p_user: userId, p_kind: kind });
    const status = (error as Error & { status?: number }).status;
    if (status === 429) {
      return fail(503, 'ai_busy', 'Yapay zekâ servisi şu an yoğun. Biraz sonra tekrar dene (hakkın düşmedi).');
    }
    return fail(502, 'ai_failed', 'Yapay zekâ yanıt veremedi. Tekrar dene (hakkın düşmedi).');
  }
});
