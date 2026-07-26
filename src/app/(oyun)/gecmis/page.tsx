import { BorcButonu } from "@/components/BorcButonu";
import { getHistory } from "@/lib/data";
import { haftaAraligi, yuzde } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function GecmisSayfasi() {
  const gecmis = await getHistory();
  if (!gecmis) return null;

  const { me, profiles, seasons, unpaid } = gecmis;

  // Kişi başı kupa sayısı
  const kupalar = new Map<string, number>();
  for (const s of seasons) {
    if (s.season.winner_id) {
      kupalar.set(
        s.season.winner_id,
        (kupalar.get(s.season.winner_id) ?? 0) + 1
      );
    }
  }

  // Kişi başı ödenmemiş döner borcu
  const borclar = new Map<string, number>();
  for (const s of seasons) {
    if (s.debt && !s.debt.paid) {
      borclar.set(
        s.debt.debtor_id,
        (borclar.get(s.debt.debtor_id) ?? 0) + s.debt.amount
      );
    }
  }

  return (
    <div className="space-y-4 pt-2">
      <section className="kart">
        <h2 className="text-sm font-bold text-stone-400">Genel durum</h2>
        <div className="mt-3 space-y-3">
          {profiles.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <span className="text-2xl">{p.avatar_emoji}</span>
              <div className="flex-1">
                <p className="text-sm font-semibold">
                  {p.id === me.id ? "Sen" : p.display_name}
                </p>
                <p className="text-xs text-stone-500">
                  {kupalar.get(p.id) ?? 0} hafta kazandı
                </p>
              </div>
              <span
                className={`text-sm font-bold tabular-nums ${
                  (borclar.get(p.id) ?? 0) > 0
                    ? "text-kebab-400"
                    : "text-stone-600"
                }`}
              >
                {borclar.get(p.id) ?? 0} 🌯 borç
              </span>
            </div>
          ))}
        </div>
        {unpaid > 0 && (
          <p className="mt-3 border-t border-stone-800 pt-3 text-xs text-stone-500">
            Toplam {unpaid} döner ödenmeyi bekliyor. Mutlu&apos;ya gidilecek.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="pt-1 text-sm font-bold text-stone-400">
          Geçmiş sezonlar ({seasons.length})
        </h2>

        {seasons.length === 0 ? (
          <div className="kart text-center text-sm text-stone-500">
            Daha bir sezon bitmedi. İlk kapışma sürüyor.
          </div>
        ) : (
          seasons.map(({ season, scores, debt }) => {
            const kazanan = profiles.find((p) => p.id === season.winner_id);
            const borclu = profiles.find((p) => p.id === debt?.debtor_id);

            return (
              <div key={season.id} className="kart space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wide text-stone-500">
                    {haftaAraligi(season.starts_at, season.ends_at)}
                  </span>
                  {season.stake > 1 && (
                    <span className="etiket bg-kebab-950 text-kebab-300">
                      {season.stake} döner
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {scores.map((s) => {
                    const kazandi = s.profile.id === season.winner_id;
                    return (
                      <div
                        key={s.profile.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <span>{s.profile.avatar_emoji}</span>
                        <span
                          className={`flex-1 truncate ${
                            kazandi
                              ? "font-bold text-emerald-300"
                              : "text-stone-400"
                          }`}
                        >
                          {s.profile.id === me.id ? "Sen" : s.profile.display_name}
                          {kazandi && " 🏆"}
                        </span>
                        <span className="text-xs tabular-nums text-stone-600">
                          {s.approvedPoints}/{s.totalPoints}
                        </span>
                        <span className="w-14 text-right font-bold tabular-nums">
                          {yuzde(s.ratio)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between border-t border-stone-800 pt-3">
                  {!kazanan ? (
                    <span className="text-xs text-stone-500">
                      Berabere — ödül bir sonraki haftaya katlandı.
                    </span>
                  ) : (
                    <span className="text-xs text-stone-400">
                      <span className="font-semibold text-stone-300">
                        {borclu?.id === me.id ? "Sen" : borclu?.display_name}
                      </span>{" "}
                      {debt?.amount ?? 1} döner{" "}
                      {debt?.paid ? "ödedi ✅" : "borçlu"}
                    </span>
                  )}
                  {debt && <BorcButonu debtId={debt.id} odendi={debt.paid} />}
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
