const TR = "tr-TR";
const TZ = "Europe/Istanbul";

export function tarih(iso: string) {
  return new Date(iso).toLocaleDateString(TR, {
    day: "numeric",
    month: "short",
    timeZone: TZ,
  });
}

export function tarihSaat(iso: string) {
  return new Date(iso).toLocaleString(TR, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  });
}

export function haftaAraligi(startsAt: string, endsAt: string) {
  // ends_at hariç olduğu için son günü göstermek adına 1 gün geri alıyoruz.
  const bitis = new Date(new Date(endsAt).getTime() - 1000);
  return `${tarih(startsAt)} – ${tarih(bitis.toISOString())}`;
}

/** "2 gün 4 saat" gibi kaba ama okunur bir kalan süre. */
export function kalanSure(hedefIso: string, simdi = Date.now()) {
  const fark = new Date(hedefIso).getTime() - simdi;
  if (fark <= 0) return null;

  const dakika = Math.floor(fark / 60000);
  const saat = Math.floor(dakika / 60);
  const gun = Math.floor(saat / 24);

  if (gun > 0) return `${gun} gün ${saat % 24} saat`;
  if (saat > 0) return `${saat} saat ${dakika % 60} dk`;
  return `${dakika} dk`;
}

export function yuzde(n: number) {
  return `%${Number.isInteger(n) ? n : n.toFixed(1)}`;
}
