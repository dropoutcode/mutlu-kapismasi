# 🌯 Mutlu Kapışması

İki kişilik todo düellosu. Herkes kendi haftalık tasklarını girer, rakip
onaylar, hafta sonunda **başarı oranı düşük olan Mutlu Döner ısmarlar.**

Kapalı devre: sadece iki hesap için tasarlandı.

---

## Kurallar

**Sezon = 1 hafta.** Pazartesi 00:00'da açılır, Pazar 23:59'da kapanır
(Europe/Istanbul). Kapanınca oranlar dondurulur, kaybedene döner borcu yazılır,
yeni hafta sıfırdan başlar.

**Puan bütçesi: 100.** Herkes haftaya en fazla 100 puanlık task girer. Task'a
zorluğuna göre puan verirsin. Böylece "ben 3 kolay task yazdım %100 yaptım"
ile "ben 10 zor task yazdım %70 yaptım" haksızlığı olmaz.

**Başarı oranı = onaylanan puan / dağıtılan puan.** Hiç task girmemek seni
kurtarmaz: sıfır iş %0 sayılır.

**Onayı rakip verir.** "Bitirdim" dersin, istersen kanıt/not eklersin, task
rakibin ekranında onay kutusuna düşer. Onaylar ya da gerekçeyle reddeder.
Onaylanmayan puan sayılmaz.

**İtiraz hakkı: 1.** Reddedilirsen bir kez daha kanıt sunup itiraz
edebilirsin. İkinci redde task kapanır.

**Task ekleme Çarşamba 23:59'da kapanır.** Sonrasında yeni task giremezsin,
silemezsin — sadece elindekileri bitirirsin. Cumartesi günü yapamadığın task'ı
silme cazibesi böyle ortadan kalkar.

**Silme:** sadece hiç onaya gitmemiş ve ekleme süresi dolmamış task silinebilir.

**Beraberlik:** o hafta döner yok, ödül bir sonraki haftaya katlanır
(1 → 2 → 3 döner). İlk kazanan biriken tüm ödülü alır.

Bu kuralların hepsi veritabanı fonksiyonlarında zorlanıyor — tarayıcıdan
atlatılamaz.

---

## Kurulum

### 1. Supabase projesi aç

[supabase.com](https://supabase.com) → yeni proje.

### 2. Şemayı çalıştır

Supabase panelinde **SQL Editor**'ü aç, `supabase/schema.sql` dosyasının
tamamını yapıştır ve çalıştır. Tekrar çalıştırmak güvenli.

### 3. İki hesabı oluştur

**Authentication → Users → Add user** ile iki kullanıcı ekle (e-posta + şifre,
"Auto Confirm User" işaretli).

İsim ve emoji için kullanıcı eklerken **User Metadata** alanına şunu yaz:

```json
{ "display_name": "Berkay", "avatar_emoji": "🦊" }
```

Yazmazsan isim e-postanın @ öncesi kısmı, emoji 🌯 olur. Sonradan
`profiles` tablosundan da düzeltebilirsin.

### 4. Kaydı kapat

**Authentication → Providers → Email** altında "Enable Signups"ı kapat.
Böylece üçüncü kişi hesap açamaz.

### 5. Ortam değişkenleri

`.env.example`'ı `.env.local` olarak kopyala, Supabase panelindeki
**Project Settings → API** değerlerini gir:

```bash
cp .env.example .env.local
```

### 6. Çalıştır

```bash
npm install
npm run dev
```

http://localhost:3000

### 7. Yayına al

Repoyu [Vercel](https://vercel.com)'e bağla, aynı iki ortam değişkenini
oraya da gir. Ücretsiz plan fazlasıyla yeter.

---

## Ekranlar

| Ekran | Ne var |
|---|---|
| **Kapışma** | İki yüzde karşı karşıya, kim önde, sezon ve task-ekleme geri sayımı |
| **Tasklarım** | Kendi listen, puan bütçesi göstergesi, "bitirdim" ve itiraz |
| **Rakip** | Rakibin listesi (okunur) + onay bekleyenler kutusu |
| **Geçmiş** | Hafta hafta kim kazandı, döner borç tablosu, ödendi işaretleme |

---

## Teknik

- Next.js 15 (App Router) + TypeScript + Tailwind
- Supabase: Postgres + Auth + RLS
- Tüm yazma işlemleri `security definer` RPC fonksiyonlarından geçer.
  Tablolarda insert/update/delete policy'si **yok** — kurallar tek yerde.
- Sezon kapanışı için cron yok: her sayfa yüklenişinde `ensure_seasons()`
  süresi dolmuş sezonu kapatır, yenisini açar.

### Şema testleri

Kurallar yerel bir Postgres'te (Supabase'in `auth` katmanı taklit edilerek)
senaryo testinden geçiyor: puan bütçesi, onay/red/itiraz akışı, Çarşamba
kilidi, sezon kapanışı, kazanan hesabı, beraberlikte ödül katlanması ve
döner borcu.

```bash
supabase/tests/calistir.sh
```

Geçici bir Postgres kurar, şemayı yükler, senaryoyu koşturur, sonra temizler.
Hazır bir sunucun varsa `PGHOST`/`PGPORT` verip `--mevcut` ile çalıştır.

---

## Bilinçli tercihler

**Sezon kapanışında onay bekleyen task sayılmaz.** Son dakika "bitirdim"
yağmuru yapıp rakibe onaylama fırsatı bırakmamak işe yaramasın diye.
Cumartesi'ye bırakma.

**Onaylanmayan puan da paydada kalır.** Task girip yapmamak oranını düşürür;
girmemekle aynı şey değil.

**Onay/red geri alınamaz.** Bir kere onayladıysan bitti. İtiraz hakkı zaten
dengeyi kuruyor.
