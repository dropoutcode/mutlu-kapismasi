\set ON_ERROR_STOP on
set client_min_messages = notice;

create or replace function assert(cond boolean, msg text) returns void
language plpgsql as $$
begin
  -- "is not true" şart: NULL koşulu da başarısız sayılmalı, yoksa
  -- NULL dönen bir hesap testi sessizce geçer.
  if cond is not true then raise exception 'FAIL: % (koşul: %)', msg, coalesce(cond::text, 'NULL'); end if;
  raise notice '  ok  %', msg;
end $$;

-- Zamanı bir hafta ilerletmenin taklidi: tüm sezonları bir hafta geriye
-- kaydırıp aktif olanın süresini doldurur. Gerçekte takvim ilerler; burada
-- veriyi geriye alıyoruz ki "bu hafta" boşalsın ve week_start çakışmasın.
create or replace function hafta_ilerlet() returns void
language plpgsql as $$
begin
  update seasons set week_start = week_start - 7,
                     starts_at  = starts_at  - interval '7 days',
                     add_until  = add_until  - interval '7 days';
  update seasons set ends_at = now() - interval '1 minute' where status = 'aktif';
end $$;

-- Hata BEKLEYEN testler için
create or replace function expect_error(p_sql text, p_msg text) returns void
language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FAIL: hata bekleniyordu ama gelmedi -> %', p_msg;
exception when others then
  if sqlerrm like 'FAIL:%' then raise; end if;
  raise notice '  ok  reddedildi: % [%]', p_msg, sqlerrm;
end $$;

-- =====================================================================
\echo '--- 1) Kullanıcı açılınca profil otomatik oluşuyor mu?'
-- =====================================================================
insert into auth.users (email, raw_user_meta_data)
values ('sen@x.com',    '{"display_name":"Sen","avatar_emoji":"🐺"}'),
       ('berkay@x.com', '{"display_name":"Berkay","avatar_emoji":"🦊"}');

do $$
declare a uuid; b uuid;
begin
  select id into a from profiles where display_name = 'Sen';
  select id into b from profiles where display_name = 'Berkay';
  perform assert(a is not null and b is not null, 'iki profil de otomatik açıldı');
  perform assert((select avatar_emoji from profiles where id = a) = '🐺', 'emoji metadata''dan geldi');
end $$;

-- Kimlikleri sabitleyelim
create temp table kim as
  select (select id from profiles where display_name = 'Sen')    as sen,
         (select id from profiles where display_name = 'Berkay') as berkay;

-- =====================================================================
\echo '--- 2) Sezon açılışı'
-- =====================================================================
do $$
declare s seasons;
begin
  s := ensure_seasons();
  perform assert(s.id is not null,        'sezon açıldı');
  perform assert(s.status = 'aktif',      'sezon aktif');
  perform assert(s.stake = 1,             'ilk sezonda 1 döner oynanıyor');
  perform assert(s.add_until < s.ends_at, 'task ekleme son tarihi sezon bitiminden önce');
  perform assert(s.ends_at - s.starts_at = interval '7 days', 'sezon tam 7 gün');
  perform assert(s.add_until - s.starts_at = interval '3 days', 'ekleme penceresi 3 gün (Çarşamba sonu)');
end $$;

-- Aynı hafta tekrar çağırınca yeni sezon açmamalı
do $$
declare n int;
begin
  perform ensure_seasons();
  perform ensure_seasons();
  select count(*) into n from seasons;
  perform assert(n = 1, 'ensure_seasons tekrar çağrılınca sezon çoğalmıyor');
end $$;

-- =====================================================================
\echo '--- 3) Puan bütçesi (100) zorlanıyor mu?'
-- =====================================================================
select set_config('test.uid', (select sen::text from kim), false);

select add_task('Spor 3 gün', 30, 'salı perşembe cumartesi');
select add_task('Kitap bitir', 25, null);
select add_task('Vergi öde', 20, null);

do $$ begin
  perform assert((select sum(points) from tasks where owner_id = (select sen from kim)) = 75,
                 'toplam 75 puan dağıtıldı');
end $$;

select expect_error(
  $$ select add_task('Fazla task', 30) $$,
  '75 + 30 = 105, bütçe aşımı engellendi');

select add_task('Anneme uğra', 25);

do $$ begin
  perform assert((select sum(points) from tasks where owner_id = (select sen from kim)) = 100,
                 'tam 100 puana kadar dolduruldu');
end $$;

select expect_error($$ select add_task('Bir tane daha', 1) $$, 'bütçe dolunca 1 puan bile eklenemiyor');
select expect_error($$ select add_task('Sıfır puan', 0) $$,     'puan 0 olamaz');
select expect_error($$ select add_task('   ', 5) $$,            'boş başlık reddedildi');

-- Berkay kendi bütçesini kullanıyor (bütçeler bağımsız mı?)
select set_config('test.uid', (select berkay::text from kim), false);
select add_task('Sunum hazırla', 40);
select add_task('Koşu 5km', 10);

do $$ begin
  perform assert((select sum(points) from tasks where owner_id = (select berkay from kim)) = 50,
                 'Berkay''in bütçesi ayrı, 50 puan');
end $$;

-- =====================================================================
\echo '--- 4) Onay akışı: kendi taskını onaylayamama'
-- =====================================================================
select set_config('test.uid', (select sen::text from kim), false);

do $$
declare t uuid;
begin
  select id into t from tasks where title = 'Spor 3 gün';
  perform submit_task(t, 'fotoğraflar telefonda');
  perform assert((select status from tasks where id = t) = 'onay_bekliyor', 'task onaya gitti');
  perform assert((select proof  from tasks where id = t) = 'fotoğraflar telefonda', 'kanıt kaydedildi');
end $$;

select expect_error(
  $$ select review_task((select id from tasks where title = 'Spor 3 gün'), true) $$,
  'kendi taskını onaylayamıyorsun');

-- Berkay onaylıyor
select set_config('test.uid', (select berkay::text from kim), false);
select review_task((select id from tasks where title = 'Spor 3 gün'), true);

do $$ begin
  perform assert((select status from tasks where title = 'Spor 3 gün') = 'onaylandi', 'rakip onayladı');
  perform assert(mk_ratio((select id from seasons limit 1), (select sen from kim)) = 30.0,
                 'oran = 30/100 = %30');
end $$;

-- =====================================================================
\echo '--- 5) Red ve itiraz hakkı (1 hak)'
-- =====================================================================
select set_config('test.uid', (select sen::text from kim), false);
select submit_task((select id from tasks where title = 'Kitap bitir'), 'bitirdim valla');

select set_config('test.uid', (select berkay::text from kim), false);
select review_task((select id from tasks where title = 'Kitap bitir'), false, 'son 50 sayfa duruyor');

do $$ begin
  perform assert((select status from tasks where title = 'Kitap bitir') = 'reddedildi', 'reddedildi');
  perform assert((select reject_reason from tasks where title = 'Kitap bitir') = 'son 50 sayfa duruyor',
                 'red gerekçesi kaydedildi');
end $$;

-- Sen itiraz ediyorsun (1. ve tek hak)
select set_config('test.uid', (select sen::text from kim), false);
select submit_task((select id from tasks where title = 'Kitap bitir'), 'ekran görüntüsü attım');

do $$ begin
  perform assert((select objection_count from tasks where title = 'Kitap bitir') = 1, 'itiraz sayacı 1 oldu');
  perform assert((select status from tasks where title = 'Kitap bitir') = 'onay_bekliyor', 'tekrar onaya düştü');
end $$;

-- Berkay tekrar reddediyor → artık hak bitti
select set_config('test.uid', (select berkay::text from kim), false);
select review_task((select id from tasks where title = 'Kitap bitir'), false, 'yine olmadı');

select set_config('test.uid', (select sen::text from kim), false);
select expect_error(
  $$ select submit_task((select id from tasks where title = 'Kitap bitir'), 'yaa') $$,
  'itiraz hakkı bitti, ikinci itiraz yok');

-- Zaten onaylanmış task tekrar gönderilemez
select expect_error(
  $$ select submit_task((select id from tasks where title = 'Spor 3 gün')) $$,
  'onaylanmış task tekrar gönderilemiyor');

-- Onay beklemeyeni değerlendiremezsin
select set_config('test.uid', (select berkay::text from kim), false);
select expect_error(
  $$ select review_task((select id from tasks where title = 'Vergi öde'), true) $$,
  'onay beklemeyen task değerlendirilemiyor');

-- =====================================================================
\echo '--- 6) Silme kuralları'
-- =====================================================================
select set_config('test.uid', (select sen::text from kim), false);
select expect_error(
  $$ select delete_task((select id from tasks where title = 'Spor 3 gün')) $$,
  'onay sürecine girmiş task silinemiyor');

select expect_error(
  $$ select delete_task((select id from tasks where title = 'Sunum hazırla')) $$,
  'başkasının taskı silinemiyor');

select delete_task((select id from tasks where title = 'Vergi öde'));
do $$ begin
  perform assert((select count(*) from tasks where title = 'Vergi öde') = 0, 'açık task silinebildi');
end $$;

-- =====================================================================
\echo '--- 7) Çarşamba sonrası task ekleme kilidi'
-- =====================================================================
update seasons set add_until = now() - interval '1 hour';

select expect_error($$ select add_task('Geç kalan task', 5) $$, 'ekleme süresi dolunca task eklenemiyor');
select expect_error(
  $$ select delete_task((select id from tasks where title = 'Anneme uğra')) $$,
  'ekleme süresi dolunca silme de kapanıyor');

-- Ama elindekini bitirebiliyorsun
select submit_task((select id from tasks where title = 'Anneme uğra'), 'uğradım');
do $$ begin
  perform assert((select status from tasks where title = 'Anneme uğra') = 'onay_bekliyor',
                 'süre dolsa da mevcut task bitirilebiliyor');
end $$;

-- =====================================================================
\echo '--- 8) Sezon kapanışı, kazanan ve döner borcu'
-- =====================================================================
-- Skor durumu: Sen 30/100 (=%30, biri onayda bekliyor -> sayılmaz)
--              Berkay 0/50  (=%0)
-- Sezonu geçmişe alıp kapatıyoruz.
select hafta_ilerlet();

-- Regresyon: task girip hiçbirini bitirmeyen oyuncunun oranı NULL değil 0 olmalı.
-- Aksi halde karşılaştırma NULL'a düşer ve hiçbir şey yapmayan kişi kaybetmez.
do $$
declare s uuid := (select id from seasons limit 1);
begin
  perform assert(mk_ratio(s, (select berkay from kim)) = 0,
                 'hiç onaylanmış taskı olmayan oyuncunun oranı %0 (NULL değil)');
  perform assert(mk_ratio(s, (select sen from kim)) = 37.5,
                 'Sen: 30 onaylı / 80 toplam = %37.5');
end $$;

do $$
declare yeni seasons; eski seasons; d doner_debts;
begin
  yeni := ensure_seasons();

  select * into eski from seasons where status = 'kapandi';
  perform assert(eski.id is not null, 'süresi dolan sezon kapandı');
  perform assert(eski.winner_id = (select sen from kim), 'Sen kazandın (%30 > %0)');

  select * into d from doner_debts where season_id = eski.id;
  perform assert(d.debtor_id = (select berkay from kim), 'borç kaybedene yazıldı');
  perform assert(d.amount = 1,  'borç 1 döner');
  perform assert(d.paid = false, 'borç ödenmemiş olarak başlıyor');

  perform assert(yeni.id <> eski.id,   'yeni hafta sezonu açıldı');
  perform assert(yeni.stake = 1,       'kazanan çıktığı için ödül birikmedi');
  perform assert(yeni.status = 'aktif','yeni sezon aktif');
end $$;

-- Kapanmış sezonun taskına dokunulamaz
select expect_error(
  $$ select submit_task((select id from tasks where title = 'Anneme uğra')) $$,
  'kapanmış sezonda işlem yapılamıyor');

-- Borç ödendi işaretleme
do $$
declare d doner_debts;
begin
  select * into d from doner_debts limit 1;
  d := pay_debt(d.id, true);
  perform assert(d.paid and d.paid_at is not null, 'döner ödendi işaretlendi');
  d := pay_debt(d.id, false);
  perform assert(not d.paid and d.paid_at is null, 'ödendi işareti geri alınabiliyor');
end $$;

-- =====================================================================
\echo '--- 9) Beraberlikte ödül katlanıyor mu?'
-- =====================================================================
-- Yeni sezonda iki taraf da hiç task girmesin -> ikisi de %0 -> berabere
select hafta_ilerlet();

do $$
declare yeni seasons; berabere seasons; n int;
begin
  yeni := ensure_seasons();

  select * into berabere from seasons
   where status = 'kapandi' order by week_start desc limit 1;
  perform assert(berabere.winner_id is null, 'iki taraf da %0 -> berabere');

  select count(*) into n from doner_debts where season_id = berabere.id;
  perform assert(n = 0, 'beraberlikte borç yazılmıyor');

  perform assert(yeni.stake = 2, 'beraberlik sonrası ödül 2 dönere katlandı');
end $$;

-- Üst üste ikinci beraberlik -> 3 döner
select hafta_ilerlet();
do $$
declare yeni seasons;
begin
  yeni := ensure_seasons();
  perform assert(yeni.stake = 3, 'ikinci beraberlikte ödül 3 dönere çıktı');
end $$;

-- Katlanmış ödül kaybedene borç olarak yazılıyor mu?
select set_config('test.uid', (select sen::text from kim), false);
select add_task('Kazanan task', 10);
do $$
declare t uuid;
begin
  select id into t from tasks where title = 'Kazanan task';
  perform submit_task(t, 'yaptım');
  perform set_config('test.uid', (select berkay::text from kim), false);
  perform review_task(t, true);
end $$;

select hafta_ilerlet();
do $$
declare kapanan seasons; d doner_debts; yeni seasons;
begin
  yeni := ensure_seasons();
  select * into kapanan from seasons where status = 'kapandi' order by week_start desc limit 1;
  select * into d from doner_debts where season_id = kapanan.id;
  perform assert(kapanan.winner_id = (select sen from kim), '%100 ile kazandın');
  perform assert(d.amount = 3, 'biriken 3 döner borç olarak yazıldı');
  perform assert(yeni.stake = 1, 'kazanan çıkınca ödül 1''e döndü');
end $$;

\echo ''
\echo '========================================='
\echo '  TÜM TESTLER GEÇTİ ✅'
\echo '========================================='
