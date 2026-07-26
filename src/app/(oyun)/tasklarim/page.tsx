import { BenimTaskKarti } from "@/components/BenimTaskKarti";
import { TaskEkleFormu } from "@/components/TaskEkleFormu";
import { getArena } from "@/lib/data";
import { tarihSaat, yuzde } from "@/lib/format";
import { PUAN_BUTCESI } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TasklarimSayfasi() {
  const arena = await getArena();
  if (!arena) return null;

  const { me, season, tasks, myScore } = arena;

  const benim = tasks.filter((t) => t.owner_id === me.id);
  const kalan = PUAN_BUTCESI - myScore.totalPoints;
  const eklemeAcik = new Date(season.add_until).getTime() > Date.now();
  const sezonAktif = season.status === "aktif";

  // Bitmemişler üstte dursun, onaylananlar dibe.
  const sirali = [...benim].sort((a, b) => {
    const agirlik = (s: string) => (s === "onaylandi" ? 1 : 0);
    return agirlik(a.status) - agirlik(b.status);
  });

  return (
    <div className="space-y-4 pt-2">
      <section className="kart">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-stone-400">Başarı oranın</span>
          <span className="text-2xl font-black tabular-nums text-kebab-400">
            {yuzde(myScore.ratio)}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-800">
          <div
            className="h-full bg-kebab-500 transition-all"
            style={{ width: `${myScore.ratio}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-stone-500">
          {myScore.approvedPoints} puan onaylandı · {myScore.totalPoints} puan
          dağıttın · {kalan} puan boşta
        </p>
      </section>

      {eklemeAcik ? (
        <TaskEkleFormu kalan={kalan} />
      ) : (
        <div className="kart text-sm text-stone-400">
          <p className="font-semibold text-stone-300">Task ekleme kapandı 🔒</p>
          <p className="mt-1 text-xs">
            Son tarih {tarihSaat(season.add_until)} idi. Artık sadece elindekileri
            bitirebilirsin.
          </p>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="pt-1 text-sm font-bold text-stone-400">
          Bu haftaki tasklar ({benim.length})
        </h2>

        {sirali.length === 0 ? (
          <div className="kart text-center text-sm text-stone-500">
            Henüz task yok. Boş liste = %0 başarı = döner senden.
          </div>
        ) : (
          sirali.map((t) => (
            <BenimTaskKarti
              key={t.id}
              task={t}
              silinebilir={eklemeAcik}
              sezonAktif={sezonAktif}
            />
          ))
        )}
      </section>
    </div>
  );
}
