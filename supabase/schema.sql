-- =====================================================================
--  MUTLU KAPIŞMASI — veritabanı şeması
--  Supabase SQL Editor'e komple yapıştırıp çalıştır.
--  Tekrar çalıştırmak güvenlidir (idempotent).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Sabitler
-- ---------------------------------------------------------------------
-- Sezon = 1 hafta (Pazartesi 00:00 → Pazar 23:59:59, Europe/Istanbul)
-- Haftalık puan bütçesi: 100
-- Task ekleme son tarihi: Çarşamba 23:59:59 (sezon başı + 3 gün)
-- İtiraz hakkı: task başına 1

create or replace function mk_tz() returns text
  language sql immutable as $$ select 'Europe/Istanbul'::text $$;

create or replace function mk_puan_butcesi() returns int
  language sql immutable as $$ select 100 $$;

create or replace function mk_itiraz_hakki() returns int
  language sql immutable as $$ select 1 $$;

-- ---------------------------------------------------------------------
-- Tablolar
-- ---------------------------------------------------------------------

create table if not exists profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_emoji text not null default '🌯',
  created_at   timestamptz not null default now()
);

create table if not exists seasons (
  id          uuid primary key default gen_random_uuid(),
  week_start  date not null unique,          -- Pazartesi (Istanbul)
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,          -- hariç (bir sonraki Pazartesi 00:00)
  add_until   timestamptz not null,          -- task ekleme son anı (hariç), Perşembe 00:00
  stake       int not null default 1,        -- kaç döner oynanıyor (beraberlikte birikir)
  status      text not null default 'aktif'
                check (status in ('aktif', 'kapandi')),
  winner_id   uuid references profiles(id),  -- null + kapandi => berabere
  closed_at   timestamptz,
  created_at  timestamptz not null default now()
);

create table if not exists tasks (
  id            uuid primary key default gen_random_uuid(),
  season_id     uuid not null references seasons(id) on delete cascade,
  owner_id      uuid not null references profiles(id) on delete cascade,
  title         text not null check (char_length(trim(title)) between 1 and 120),
  note          text,
  points        int  not null check (points between 1 and 100),
  status        text not null default 'acik'
                  check (status in ('acik', 'onay_bekliyor', 'onaylandi', 'reddedildi')),
  proof         text,          -- "bitirdim" derken bırakılan kanıt/not
  reject_reason text,          -- rakibin red gerekçesi
  objection_count int not null default 0,
  created_at    timestamptz not null default now(),
  submitted_at  timestamptz,   -- son "bitirdim" anı
  resolved_at   timestamptz    -- son onay/red anı
);

create index if not exists tasks_season_owner_idx on tasks (season_id, owner_id);

create table if not exists doner_debts (
  id         uuid primary key default gen_random_uuid(),
  season_id  uuid not null references seasons(id) on delete cascade,
  debtor_id  uuid not null references profiles(id) on delete cascade,
  amount     int  not null default 1,
  paid       boolean not null default false,
  paid_at    timestamptz,
  created_at timestamptz not null default now(),
  unique (season_id)
);

-- ---------------------------------------------------------------------
-- Yeni kullanıcı -> otomatik profil
-- ---------------------------------------------------------------------

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into profiles (id, display_name, avatar_emoji)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
             split_part(new.email, '@', 1)),
    coalesce(nullif(trim(new.raw_user_meta_data->>'avatar_emoji'), ''), '🌯')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------------
-- Sezon yönetimi
-- ---------------------------------------------------------------------

-- Verilen anın ait olduğu haftanın Pazartesi'si (Istanbul saatiyle)
create or replace function mk_week_start(p_at timestamptz default now())
returns date
language sql stable
as $$
  select date_trunc('week', (p_at at time zone mk_tz()))::date;
$$;

-- Bir oyuncunun bir sezondaki başarı oranı: onaylanan puan / toplam puan
create or replace function mk_ratio(p_season uuid, p_owner uuid)
returns numeric
language sql stable
security definer
set search_path = public
as $$
  -- coalesce şart: hiç onaylanmış task yoksa filter'lı sum NULL döner,
  -- NULL'lu karşılaştırma da hep false olacağı için hiçbir şey yapmayan
  -- oyuncu kapanışta kaybetmez. Sıfır iş = %0 olmalı.
  select case
           when coalesce(sum(points), 0) = 0 then 0
           else round(
             100.0 * coalesce(sum(points) filter (where status = 'onaylandi'), 0)
                   / sum(points), 1)
         end
  from tasks
  where season_id = p_season and owner_id = p_owner;
$$;

-- Geçmiş sezonları kapatır, kazananı hesaplar, döner borcunu yazar.
-- Sonra içinde bulunulan haftanın sezonunu (yoksa) açar ve onu döner.
create or replace function ensure_seasons()
returns seasons
language plpgsql
security definer
set search_path = public
as $$
declare
  s              seasons;
  cur_week       date := mk_week_start();
  a_id           uuid;
  b_id           uuid;
  a_ratio        numeric;
  b_ratio        numeric;
  v_winner       uuid;
  v_loser        uuid;
  next_stake     int;
  last_closed    seasons;
begin
  -- 1) Süresi dolmuş aktif sezonları kapat
  for s in
    select * from seasons
    where status = 'aktif' and ends_at <= now()
    order by week_start
  loop
    select id into a_id from profiles order by created_at, id limit 1;
    select id into b_id from profiles order by created_at, id offset 1 limit 1;

    a_ratio := coalesce(mk_ratio(s.id, a_id), 0);
    b_ratio := coalesce(mk_ratio(s.id, b_id), 0);

    v_winner := null;
    v_loser  := null;

    if a_id is not null and b_id is not null then
      if a_ratio > b_ratio then
        v_winner := a_id; v_loser := b_id;
      elsif b_ratio > a_ratio then
        v_winner := b_id; v_loser := a_id;
      end if;   -- eşitse ikisi de null kalır => berabere
    end if;

    update seasons
       set status    = 'kapandi',
           winner_id = v_winner,
           closed_at = now()
     where id = s.id;

    if v_loser is not null then
      insert into doner_debts (season_id, debtor_id, amount)
      values (s.id, v_loser, s.stake)
      on conflict (season_id) do nothing;
    end if;
  end loop;

  -- 2) Bu haftanın sezonu var mı?
  select * into s from seasons where week_start = cur_week;
  if found then
    return s;
  end if;

  -- 3) Yoksa aç. Bir önceki kapanan sezon berabereyse ödül birikir.
  select * into last_closed
    from seasons
   where status = 'kapandi'
   order by week_start desc
   limit 1;

  next_stake := 1;
  if last_closed.id is not null and last_closed.winner_id is null then
    next_stake := last_closed.stake + 1;
  end if;

  insert into seasons (week_start, starts_at, ends_at, add_until, stake)
  values (
    cur_week,
    (cur_week::timestamp) at time zone mk_tz(),
    ((cur_week + 7)::timestamp) at time zone mk_tz(),
    ((cur_week + 3)::timestamp) at time zone mk_tz(),
    next_stake
  )
  on conflict (week_start) do nothing;

  select * into s from seasons where week_start = cur_week;
  return s;
end;
$$;

-- ---------------------------------------------------------------------
-- Task işlemleri (tüm kurallar burada zorlanır)
-- ---------------------------------------------------------------------

create or replace function add_task(p_title text, p_points int, p_note text default null)
returns tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  s        seasons;
  used     int;
  t        tasks;
  v_title  text := trim(coalesce(p_title, ''));
begin
  if auth.uid() is null then
    raise exception 'Giriş yapman lazım.';
  end if;
  if char_length(v_title) = 0 then
    raise exception 'Task başlığı boş olamaz.';
  end if;
  if char_length(v_title) > 120 then
    raise exception 'Task başlığı en fazla 120 karakter olabilir.';
  end if;
  if p_points is null or p_points < 1 or p_points > 100 then
    raise exception 'Puan 1 ile 100 arasında olmalı.';
  end if;

  s := ensure_seasons();

  if now() >= s.add_until then
    raise exception 'Task ekleme süresi doldu (Çarşamba 23:59). Bu hafta artık yeni task giremezsin.';
  end if;

  select coalesce(sum(points), 0) into used
    from tasks where season_id = s.id and owner_id = auth.uid();

  if used + p_points > mk_puan_butcesi() then
    raise exception 'Puan bütçesi aşılıyor. Kalan puanın: %', mk_puan_butcesi() - used;
  end if;

  insert into tasks (season_id, owner_id, title, note, points)
  values (s.id, auth.uid(), v_title, nullif(trim(coalesce(p_note, '')), ''), p_points)
  returning * into t;

  return t;
end;
$$;

-- "Bitirdim" — onaya gönder
create or replace function submit_task(p_task_id uuid, p_proof text default null)
returns tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  t tasks;
  s seasons;
begin
  select * into t from tasks where id = p_task_id;
  if not found then
    raise exception 'Task bulunamadı.';
  end if;
  if t.owner_id <> auth.uid() then
    raise exception 'Bu task senin değil.';
  end if;

  select * into s from seasons where id = t.season_id;
  if s.status <> 'aktif' then
    raise exception 'Bu sezon kapandı, artık işlem yapamazsın.';
  end if;

  if t.status = 'onaylandi' then
    raise exception 'Bu task zaten onaylanmış.';
  end if;
  if t.status = 'onay_bekliyor' then
    raise exception 'Bu task zaten onay bekliyor.';
  end if;
  if t.status = 'reddedildi' and t.objection_count >= mk_itiraz_hakki() then
    raise exception 'İtiraz hakkın bitti, bu task kapandı.';
  end if;

  update tasks
     set status          = 'onay_bekliyor',
         proof           = nullif(trim(coalesce(p_proof, '')), ''),
         submitted_at    = now(),
         objection_count = objection_count + case when t.status = 'reddedildi' then 1 else 0 end
   where id = p_task_id
  returning * into t;

  return t;
end;
$$;

-- Rakibin task'ını onayla / reddet
create or replace function review_task(p_task_id uuid, p_approve boolean, p_reason text default null)
returns tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  t tasks;
  s seasons;
begin
  select * into t from tasks where id = p_task_id;
  if not found then
    raise exception 'Task bulunamadı.';
  end if;
  if t.owner_id = auth.uid() then
    raise exception 'Kendi taskını onaylayamazsın.';
  end if;
  if t.status <> 'onay_bekliyor' then
    raise exception 'Bu task onay beklemiyor.';
  end if;

  select * into s from seasons where id = t.season_id;
  if s.status <> 'aktif' then
    raise exception 'Bu sezon kapandı, artık işlem yapamazsın.';
  end if;

  update tasks
     set status        = case when p_approve then 'onaylandi' else 'reddedildi' end,
         reject_reason = case when p_approve then null
                              else nullif(trim(coalesce(p_reason, '')), '') end,
         resolved_at   = now()
   where id = p_task_id
  returning * into t;

  return t;
end;
$$;

-- Task sil — sadece hiç onaya gitmemişse ve ekleme süresi dolmamışsa
create or replace function delete_task(p_task_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t tasks;
  s seasons;
begin
  select * into t from tasks where id = p_task_id;
  if not found then
    raise exception 'Task bulunamadı.';
  end if;
  if t.owner_id <> auth.uid() then
    raise exception 'Bu task senin değil.';
  end if;
  if t.status <> 'acik' then
    raise exception 'Onay sürecine girmiş task silinemez.';
  end if;

  select * into s from seasons where id = t.season_id;
  if now() >= s.add_until then
    raise exception 'Task ekleme süresi doldu, artık silemezsin.';
  end if;

  delete from tasks where id = p_task_id;
end;
$$;

-- Döner ödendi işaretle (borçlu olmayan da işaretleyebilir — "aldım" demek için)
create or replace function pay_debt(p_debt_id uuid, p_paid boolean default true)
returns doner_debts
language plpgsql
security definer
set search_path = public
as $$
declare
  d doner_debts;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapman lazım.';
  end if;

  update doner_debts
     set paid    = p_paid,
         paid_at = case when p_paid then now() else null end
   where id = p_debt_id
  returning * into d;

  if not found then
    raise exception 'Borç kaydı bulunamadı.';
  end if;

  return d;
end;
$$;

-- ---------------------------------------------------------------------
-- RLS — okuma serbest (2 kişilik kapalı devre), yazma sadece fonksiyonlar
-- ---------------------------------------------------------------------

alter table profiles     enable row level security;
alter table seasons      enable row level security;
alter table tasks        enable row level security;
alter table doner_debts  enable row level security;

drop policy if exists "profiles okunur"    on profiles;
drop policy if exists "seasons okunur"     on seasons;
drop policy if exists "tasks okunur"       on tasks;
drop policy if exists "debts okunur"       on doner_debts;
drop policy if exists "kendi profilini guncelle" on profiles;

create policy "profiles okunur"   on profiles    for select to authenticated using (true);
create policy "seasons okunur"    on seasons     for select to authenticated using (true);
create policy "tasks okunur"      on tasks       for select to authenticated using (true);
create policy "debts okunur"      on doner_debts for select to authenticated using (true);

create policy "kendi profilini guncelle" on profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Insert/update/delete için policy YOK: tüm yazma işlemleri yukarıdaki
-- security definer fonksiyonlarından geçmek zorunda. Kurallar böyle
-- tarayıcıdan atlatılamaz hale geliyor.

grant execute on function ensure_seasons()                       to authenticated;
grant execute on function add_task(text, int, text)              to authenticated;
grant execute on function submit_task(uuid, text)                to authenticated;
grant execute on function review_task(uuid, boolean, text)       to authenticated;
grant execute on function delete_task(uuid)                      to authenticated;
grant execute on function pay_debt(uuid, boolean)                to authenticated;
grant execute on function mk_ratio(uuid, uuid)                   to authenticated;
