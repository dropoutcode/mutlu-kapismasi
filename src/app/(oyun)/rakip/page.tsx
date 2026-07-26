import { DurumEtiketi } from "@/components/DurumEtiketi";
import { OnayKarti } from "@/components/OnayKarti";
import { getArena } from "@/lib/data";
import { yuzde } from "@/lib/format";
import { PUAN_BUTCESI } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function RakipSayfasi() {
  const arena = await getArena();
  if (!arena) return null;

  const { me, opponent, oppScore, tasks, season } = arena;

  if (!opponent || !oppScore) {
    return (
      <div className="kart mt-6 text-center text-sm text-stone-400">
        Rakip henüz yok.
      </div>
    );
  }

  const onunkiler = tasks.filter((t) => t.owner_id !== me.id);
  const bekleyenler = onunkiler.filter((t) => t.status === "onay_bekliyor");
  const digerleri = onunkiler.filter((t) => t.status !== "onay_bekliyor");
  const sezonAktif = season.status === "aktif";

  return (
    <div className="space-y-4 pt-2">
      <section className="kart">
        <div className="flex items-center gap-3">
          <span className="text-3xl">{opponent.avatar_emoji}</span>
          <div className="flex-1">
            <p className="font-bold">{opponent.display_name}</p>
            <p className="text-xs text-stone-500">
              {oppScore.approvedPoints}/{oppScore.totalPoints} puan ·{" "}
              {PUAN_BUTCESI - oppScore.totalPoints} puan boşta
            </p>
          </div>
          <span className="text-2xl font-black tabular-nums text-sky-400">
            {yuzde(oppScore.ratio)}
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-800">
          <div
            className="h-full bg-sky-500 transition-all"
            style={{ width: `${oppScore.ratio}%` }}
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold text-stone-400">
          Onay bekleyenler ({bekleyenler.length})
        </h2>

        {bekleyenler.length === 0 ? (
          <div className="kart text-center text-sm text-stone-500">
            Şu an onayını bekleyen bir şey yok.
          </div>
        ) : !sezonAktif ? (
          <div className="kart text-center text-sm text-stone-500">
            Sezon kapandı, artık onaylayamazsın.
          </div>
        ) : (
          bekleyenler.map((t) => <OnayKarti key={t.id} task={t} />)
        )}
      </section>

      <section className="space-y-3">
        <h2 className="pt-1 text-sm font-bold text-stone-400">
          Diğer taskları ({digerleri.length})
        </h2>

        {digerleri.length === 0 ? (
          <div className="kart text-center text-sm text-stone-500">
            Başka task girmemiş.
          </div>
        ) : (
          digerleri.map((t) => (
            <div key={t.id} className="kart">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <p
                    className={`text-sm font-semibold leading-snug ${
                      t.status === "onaylandi"
                        ? "text-stone-500 line-through"
                        : "text-stone-200"
                    }`}
                  >
                    {t.title}
                  </p>
                  {t.note && (
                    <p className="mt-0.5 text-xs text-stone-600">{t.note}</p>
                  )}
                  <div className="mt-1.5">
                    <DurumEtiketi durum={t.status} />
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-stone-800 px-2 py-1 text-xs font-bold tabular-nums text-stone-400">
                  {t.points}p
                </span>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
