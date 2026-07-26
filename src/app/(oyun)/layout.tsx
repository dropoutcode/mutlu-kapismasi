import { AltMenu } from "@/components/AltMenu";
import { cikisYap } from "@/app/actions";
import { getArena } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function OyunLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const arena = await getArena();

  // Rakibin bana gönderdiği, onay bekleyen task sayısı → menüdeki rozet
  const bekleyen = arena
    ? arena.tasks.filter(
        (t) => t.owner_id !== arena.me.id && t.status === "onay_bekliyor"
      ).length
    : 0;

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="flex items-center justify-between px-4 pb-2 pt-5">
        <div>
          <h1 className="text-lg font-black tracking-tight">
            Mutlu <span className="text-kebab-500">Kapışması</span>
          </h1>
          {arena && (
            <p className="text-xs text-stone-500">
              {arena.me.avatar_emoji} {arena.me.display_name}
            </p>
          )}
        </div>
        <form action={cikisYap}>
          <button className="text-xs text-stone-500 underline underline-offset-2">
            Çıkış
          </button>
        </form>
      </header>

      <main className="flex-1 px-4 pb-28">{children}</main>

      <AltMenu bekleyen={bekleyen} />
    </div>
  );
}
