"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { taskEkle, type ActionState } from "@/app/actions";

const HIZLI_PUAN = [5, 10, 20, 30];

function Buton({ kalan }: { kalan: number }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn-ana w-full" disabled={pending || kalan <= 0}>
      {pending ? "Ekleniyor…" : "Task ekle"}
    </button>
  );
}

export function TaskEkleFormu({ kalan }: { kalan: number }) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    taskEkle,
    {}
  );
  const [puan, setPuan] = useState(10);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      form.current?.reset();
      setPuan(10);
    }
  }, [state.ok]);

  return (
    <form ref={form} action={formAction} className="kart space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-bold">Yeni task</h2>
        <span
          className={`text-xs font-semibold tabular-nums ${
            kalan <= 0 ? "text-red-400" : "text-stone-500"
          }`}
        >
          {kalan} puan kaldı
        </span>
      </div>

      <input
        className="girdi"
        name="title"
        placeholder="Ne yapacaksın?"
        maxLength={120}
        required
      />

      <input
        className="girdi"
        name="note"
        placeholder="Detay (opsiyonel)"
        maxLength={300}
      />

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs text-stone-500">Zorluk puanı</span>
          <span className="text-sm font-bold tabular-nums text-kebab-400">
            {puan}
          </span>
        </div>
        <div className="flex gap-2">
          {HIZLI_PUAN.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPuan(p)}
              className={`flex-1 rounded-xl border py-2 text-sm font-semibold transition ${
                puan === p
                  ? "border-kebab-500 bg-kebab-500/15 text-kebab-300"
                  : "border-stone-700 text-stone-400"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <input
          type="range"
          min={1}
          max={Math.max(1, Math.min(100, kalan || 1))}
          value={puan}
          onChange={(e) => setPuan(Number(e.target.value))}
          className="mt-3 w-full accent-kebab-500"
        />
        <input type="hidden" name="points" value={puan} />
      </div>

      {state.error && (
        <p className="rounded-xl border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="rounded-xl border border-emerald-900 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-300">
          {state.ok}
        </p>
      )}

      <Buton kalan={kalan} />
    </form>
  );
}
