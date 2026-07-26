import Link from "next/link";
import { GeriSayim } from "@/components/GeriSayim";
import { getArena } from "@/lib/data";
import { haftaAraligi, yuzde } from "@/lib/format";
import { PUAN_BUTCESI, type Score } from "@/lib/types";

export const dynamic = "force-dynamic";

function Taraf({ skor, ben }: { skor: Score; ben: boolean }) {
  return (
    <div className="flex-1 text-center">
      <div className="text-4xl">{skor.profile.avatar_emoji}</div>
      <p className="mt-1 truncate text-sm font-semibold">
        {ben ? "Sen" : skor.profile.display_name}
      </p>
      <p
        className={`mt-1 text-3xl font-black tabular-nums ${
          ben ? "text-kebab-400" : "text-sky-400"
        }`}
      >
        {yuzde(skor.ratio)}
      </p>
      <p className="mt-0.5 text-[11px] text-stone-500">
        {skor.approvedPoints}/{skor.totalPoints} puan
      </p>
    </div>
  );
}

export default async function KapismaSayfasi() {
  const arena = await getArena();
  if (!arena) return null;

  const { me, opponent, season, myScore, oppScore } = arena;

  if (!opponent || !oppScore) {
    return (
      <div className="kart mt-6 text-center">
        <div className="text-4xl">🫥</div>
        <h2 className="mt-2 font-bold">Rakip yok</h2>
        <p className="mt-1 text-sm text-stone-400">
          Supabase&apos;de ikinci kullanıcıyı da oluştur, kapışma o zaman başlar.
        </p>
      </div>
    );
  }

  const fark = Math.round((myScore.ratio - oppScore.ratio) * 10) / 10;
  const onde = fark > 0 ? "sen" : fark < 0 ? "rakip" : "berabere";

  const toplam = myScore.ratio + oppScore.ratio;
  const benimPay = toplam === 0 ? 50 : (myScore.ratio / toplam) * 100;

  const bekleyen = arena.tasks.filter(
    (t) => t.owner_id !== me.id && t.status === "onay_bekliyor"
  ).length;

  const kalanButce = PUAN_BUTCESI - myScore.totalPoints;
  const eklemeAcik = new Date(season.add_until).getTime() > Date.now();

  return (
    <div className="space-y-4 pt-2">
      {/* Skor tabelası */}
      <section className="kart bg-gradient-to-b from-gece-800 to-gece-900">
        <p className="text-center text-[11px] uppercase tracking-widest text-stone-500">
          {haftaAraligi(season.starts_at, season.ends_at)}
        </p>

        <div className="mt-3 flex items-start">
          <Taraf skor={myScore} ben />
          <div className="px-1 pt-8 text-xs font-black text-stone-600">VS</div>
          <Taraf skor={oppScore} ben={false} />
        </div>

        {/* Kim ne kadar önde — tek çubukta karşılıklı */}
        <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-stone-800">
          <div
            className="bg-kebab-500 transition-all"
            style={{ width: `${benimPay}%` }}
          />
          <div
            className="bg-sky-500 transition-all"
            style={{ width: `${100 - benimPay}%` }}
          />
        </div>

        <p className="mt-3 text-center text-sm font-semibold">
          {onde === "berabere" ? (
            <span className="text-stone-400">
              Berabere. Bu gidişle döner yok.
            </span>
          ) : onde === "sen" ? (
            <span className="text-kebab-400">
              {fark} puan öndesin 💪
            </span>
          ) : (
            <span className="text-sky-400">
              {opponent.display_name} {Math.abs(fark)} puan önde 😬
            </span>
          )}
        </p>

        {season.stake > 1 && (
          <p className="mt-2 text-center text-xs font-semibold text-kebab-300">
            🔥 Bu hafta {season.stake} döner oynanıyor (beraberlikten birikti)
          </p>
        )}
      </section>

      {/* Süreler */}
      <section className="grid grid-cols-2 gap-3">
        <div className="kart">
          <p className="text-[11px] uppercase tracking-wide text-stone-500">
            Sezon bitimine
          </p>
          <p className="mt-1 text-lg font-bold text-stone-100">
            <GeriSayim hedef={season.ends_at} bitince="Bitti" />
          </p>
        </div>
        <div className="kart">
          <p className="text-[11px] uppercase tracking-wide text-stone-500">
            Task eklemeye
          </p>
          <p className="mt-1 text-lg font-bold text-stone-100">
            <GeriSayim hedef={season.add_until} bitince="Kapandı" />
          </p>
        </div>
      </section>

      {/* Eyleme çağrılar */}
      {bekleyen > 0 && (
        <Link href="/rakip" className="block">
          <div className="kart flex items-center gap-3 border-kebab-700 bg-kebab-950/40">
            <span className="text-2xl">👀</span>
            <div className="flex-1">
              <p className="text-sm font-bold text-kebab-300">
                {bekleyen} task onayını bekliyor
              </p>
              <p className="text-xs text-stone-400">
                {opponent.display_name} bitirdim diyor. Bakalım.
              </p>
            </div>
            <span className="text-stone-600">›</span>
          </div>
        </Link>
      )}

      {eklemeAcik && kalanButce > 0 && (
        <Link href="/tasklarim" className="block">
          <div className="kart flex items-center gap-3">
            <span className="text-2xl">📝</span>
            <div className="flex-1">
              <p className="text-sm font-bold">
                {kalanButce} puanlık boşluğun var
              </p>
              <p className="text-xs text-stone-400">
                Dağıtmadığın puan sonunda aleyhine değil ama boş durma.
              </p>
            </div>
            <span className="text-stone-600">›</span>
          </div>
        </Link>
      )}

      {/* Özet satırları */}
      <section className="kart space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-stone-400">Senin taskların</span>
          <span className="font-semibold tabular-nums">
            {myScore.doneCount}/{myScore.taskCount} bitti
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-stone-400">{opponent.display_name}</span>
          <span className="font-semibold tabular-nums">
            {oppScore.doneCount}/{oppScore.taskCount} bitti
          </span>
        </div>
        {myScore.pendingPoints > 0 && (
          <div className="flex justify-between border-t border-stone-800 pt-2">
            <span className="text-stone-400">Onayda bekleyen puanın</span>
            <span className="font-semibold tabular-nums text-amber-400">
              {myScore.pendingPoints}
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
