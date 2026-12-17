-- Akıllı Kampüs Asistanı: yapay zekâ günlük kullanım limitleri.
-- Supabase Dashboard > SQL Editor'e yapıştırıp bir kez çalıştırın.
--
-- Güvenlik modeli:
--  * Tablolarda RLS açık; uygulama (anon / authenticated) tablolara YAZAMAZ.
--  * Limit sayacını yalnızca Edge Function (service_role) artırır.
--  * Kullanıcı yalnızca kendi kullanım satırlarını OKUYABİLİR.

-- 1) Limit ayarları (sonradan değiştirilebilir: tabloyu güncellemeniz yeterli).
create table if not exists public.ai_limits (
  kind text primary key check (kind in ('chat', 'pdf', 'photo')),
  daily_limit integer not null check (daily_limit >= 0)
);

insert into public.ai_limits (kind, daily_limit) values
  ('chat', 20),
  ('pdf', 3),
  ('photo', 5)
on conflict (kind) do nothing;

alter table public.ai_limits enable row level security;
revoke all on table public.ai_limits from anon, authenticated;
grant select on table public.ai_limits to authenticated;
create policy "Limitleri giriş yapan kullanıcılar okuyabilir"
  on public.ai_limits for select to authenticated
  using (true);

-- 2) Günlük kullanım sayaçları (kullanıcı + gün + tür başına bir satır).
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('chat', 'pdf', 'photo')),
  used integer not null default 0 check (used >= 0),
  primary key (user_id, day, kind)
);

alter table public.ai_usage enable row level security;
revoke all on table public.ai_usage from anon, authenticated;
grant select on table public.ai_usage to authenticated;
create policy "Kullanıcı yalnızca kendi kullanımını görür"
  on public.ai_usage for select to authenticated
  using ((select auth.uid()) = user_id);

-- 3) Atomik hak tüketme: limit doluysa satır artmaz ve allowed=false döner.
--    Gün, Türkiye saatine göre hesaplanır.
create or replace function public.consume_ai_quota(p_user uuid, p_kind text)
returns table (allowed boolean, used integer, daily_limit integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_day date := (now() at time zone 'Europe/Istanbul')::date;
  v_used integer;
begin
  select l.daily_limit into v_limit from public.ai_limits l where l.kind = p_kind;
  if v_limit is null then
    return query select false, 0, 0;
    return;
  end if;

  insert into public.ai_usage as u (user_id, day, kind, used)
  values (p_user, v_day, p_kind, 1)
  on conflict (user_id, day, kind)
  do update set used = u.used + 1
  where u.used < v_limit
  returning u.used into v_used;

  if v_used is null then
    select u.used into v_used from public.ai_usage u
      where u.user_id = p_user and u.day = v_day and u.kind = p_kind;
    return query select false, coalesce(v_used, 0), v_limit;
  else
    return query select true, v_used, v_limit;
  end if;
end;
$$;

-- Yapay zekâ çağrısı başarısız olursa kullanıcının hakkı geri verilir.
create or replace function public.refund_ai_quota(p_user uuid, p_kind text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.ai_usage
     set used = greatest(used - 1, 0)
   where user_id = p_user
     and kind = p_kind
     and day = (now() at time zone 'Europe/Istanbul')::date;
$$;

-- Bu fonksiyonları yalnızca service_role (Edge Function) çağırabilir.
revoke all on function public.consume_ai_quota(uuid, text) from public, anon, authenticated;
revoke all on function public.refund_ai_quota(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, text) to service_role;
grant execute on function public.refund_ai_quota(uuid, text) to service_role;
