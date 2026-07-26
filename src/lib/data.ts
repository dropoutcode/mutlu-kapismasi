import { createClient } from "@/lib/supabase/server";
import type { DonerDebt, Profile, Score, Season, Task } from "@/lib/types";

/** SQL'deki mk_ratio ile birebir aynı hesap: onaylanan puan / toplam puan. */
export function scoreFor(profile: Profile, tasks: Task[]): Score {
  const mine = tasks.filter((t) => t.owner_id === profile.id);
  const totalPoints = mine.reduce((a, t) => a + t.points, 0);
  const approvedPoints = mine
    .filter((t) => t.status === "onaylandi")
    .reduce((a, t) => a + t.points, 0);
  const pendingPoints = mine
    .filter((t) => t.status === "onay_bekliyor")
    .reduce((a, t) => a + t.points, 0);

  return {
    profile,
    totalPoints,
    approvedPoints,
    pendingPoints,
    ratio:
      totalPoints === 0
        ? 0
        : Math.round((1000 * approvedPoints) / totalPoints) / 10,
    taskCount: mine.length,
    doneCount: mine.filter((t) => t.status === "onaylandi").length,
  };
}

export type ArenaData = {
  me: Profile;
  opponent: Profile | null;
  season: Season;
  tasks: Task[];
  myScore: Score;
  oppScore: Score | null;
};

/**
 * Ana veri yükleyici. ensure_seasons() her istekte çağrılıyor: biten
 * sezonları kapatıp bu haftanınkini açıyor. Ayrı bir cron'a gerek kalmıyor.
 */
export async function getArena(): Promise<ArenaData | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: season, error: seasonError } = await supabase
    .rpc("ensure_seasons")
    .single<Season>();
  if (seasonError || !season) {
    throw new Error(seasonError?.message ?? "Sezon açılamadı.");
  }

  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true })
    .returns<Profile[]>();
  if (profileError) throw new Error(profileError.message);

  const me = profiles?.find((p) => p.id === user.id);
  if (!me) throw new Error("Profilin bulunamadı. Şemayı çalıştırdın mı?");
  const opponent = profiles?.find((p) => p.id !== user.id) ?? null;

  const { data: tasks, error: taskError } = await supabase
    .from("tasks")
    .select("*")
    .eq("season_id", season.id)
    .order("created_at", { ascending: true })
    .returns<Task[]>();
  if (taskError) throw new Error(taskError.message);

  const all = tasks ?? [];

  return {
    me,
    opponent,
    season,
    tasks: all,
    myScore: scoreFor(me, all),
    oppScore: opponent ? scoreFor(opponent, all) : null,
  };
}

export type PastSeason = {
  season: Season;
  scores: Score[];
  debt: DonerDebt | null;
};

export async function getHistory(): Promise<{
  me: Profile;
  profiles: Profile[];
  seasons: PastSeason[];
  unpaid: number;
} | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  await supabase.rpc("ensure_seasons");

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true })
    .returns<Profile[]>();

  const me = profiles?.find((p) => p.id === user.id);
  if (!me) throw new Error("Profilin bulunamadı.");

  const { data: closed } = await supabase
    .from("seasons")
    .select("*")
    .eq("status", "kapandi")
    .order("week_start", { ascending: false })
    .returns<Season[]>();

  const seasonIds = (closed ?? []).map((s) => s.id);

  const [{ data: tasks }, { data: debts }] = await Promise.all([
    seasonIds.length
      ? supabase.from("tasks").select("*").in("season_id", seasonIds).returns<Task[]>()
      : Promise.resolve({ data: [] as Task[] }),
    seasonIds.length
      ? supabase
          .from("doner_debts")
          .select("*")
          .in("season_id", seasonIds)
          .returns<DonerDebt[]>()
      : Promise.resolve({ data: [] as DonerDebt[] }),
  ]);

  const seasons: PastSeason[] = (closed ?? []).map((season) => {
    const seasonTasks = (tasks ?? []).filter((t) => t.season_id === season.id);
    return {
      season,
      scores: (profiles ?? []).map((p) => scoreFor(p, seasonTasks)),
      debt: (debts ?? []).find((d) => d.season_id === season.id) ?? null,
    };
  });

  const unpaid = (debts ?? [])
    .filter((d) => !d.paid)
    .reduce((a, d) => a + d.amount, 0);

  return { me, profiles: profiles ?? [], seasons, unpaid };
}
