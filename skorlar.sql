-- Yıldızlı Gece oyunu için Supabase skor tablosu ve fonksiyonları
-- Supabase > SQL Düzenleyici'de çalıştırılır.

create table if not exists public.skorlar (
  id bigint generated always as identity primary key,
  oyun text not null,
  oyuncu text not null,
  puan int not null,
  zaman timestamptz not null default now()
);

-- Tabloya doğrudan erişim kapalı; sadece aşağıdaki fonksiyonlar kullanılır.
alter table public.skorlar enable row level security;

create or replace function public.skor_kaydet(p_oyun text, p_oyuncu text, p_puan int)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare v_sira int;
begin
  if length(trim(p_oyuncu)) < 2 or length(p_oyuncu) > 20 then
    raise exception 'Oyuncu adı 2-20 karakter olmalı';
  end if;
  if p_puan < 0 or p_puan > 10000 then
    raise exception 'Geçersiz puan';
  end if;
  if length(p_oyun) > 40 then
    raise exception 'Geçersiz oyun kodu';
  end if;

  insert into public.skorlar (oyun, oyuncu, puan)
  values (p_oyun, trim(p_oyuncu), p_puan);

  select count(*) + 1 into v_sira
  from public.skorlar where oyun = p_oyun and puan > p_puan;

  return json_build_object('sira', v_sira);
end;
$$;

create or replace function public.skor_listesi(p_oyun text)
returns table (oyuncu text, puan int)
language sql
security definer
set search_path = public
as $$
  select oyuncu, puan from public.skorlar
  where oyun = p_oyun
  order by puan desc, zaman asc
  limit 10;
$$;

grant execute on function public.skor_kaydet(text, text, int) to anon, authenticated;
grant execute on function public.skor_listesi(text) to anon, authenticated;
