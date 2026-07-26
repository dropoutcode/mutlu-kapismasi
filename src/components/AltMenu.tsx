"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKLER = [
  { href: "/", label: "Kapışma", ikon: "🔥" },
  { href: "/tasklarim", label: "Tasklarım", ikon: "📝" },
  { href: "/rakip", label: "Rakip", ikon: "👀" },
  { href: "/gecmis", label: "Geçmiş", ikon: "🏆" },
];

export function AltMenu({ bekleyen }: { bekleyen: number }) {
  const yol = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-800 bg-gece-900/95 backdrop-blur">
      <div className="mx-auto flex max-w-lg">
        {LINKLER.map((l) => {
          const aktif = l.href === "/" ? yol === "/" : yol.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition ${
                aktif ? "text-kebab-400" : "text-stone-500"
              }`}
            >
              <span className="text-lg leading-none">{l.ikon}</span>
              {l.label}
              {l.href === "/rakip" && bekleyen > 0 && (
                <span className="absolute right-[22%] top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-kebab-500 px-1 text-[10px] font-bold text-gece-950">
                  {bekleyen}
                </span>
              )}
            </Link>
          );
        })}
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
