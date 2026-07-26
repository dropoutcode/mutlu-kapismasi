"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { taskDegerlendir, type ActionState } from "@/app/actions";
import { ITIRAZ_HAKKI, type Task } from "@/lib/types";

function Gonder({ etiket, sinif }: { etiket: string; sinif: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={`${sinif} flex-1`} disabled={pending}>
      {pending ? "…" : etiket}
    </button>
  );
}

export function OnayKarti({ task }: { task: Task }) {
  const [redAcik, setRedAcik] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(
    taskDegerlendir,
    {}
  );

  const itiraz = task.objection_count > 0;

  return (
    <div className="kart space-y-3 border-kebab-800/70">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <p className="font-semibold leading-snug">{task.title}</p>
          {task.note && (
            <p className="mt-0.5 text-xs text-stone-500">{task.note}</p>
          )}
        </div>
        <span className="shrink-0 rounded-lg bg-stone-800 px-2 py-1 text-xs font-bold tabular-nums text-kebab-400">
          {task.points}p
        </span>
      </div>

      {itiraz && (
        <p className="etiket bg-amber-950 text-amber-300">
          İtiraz — son hakkı ({task.objection_count}/{ITIRAZ_HAKKI})
        </p>
      )}

      <div className="rounded-xl border border-stone-800 bg-gece-950 px-3 py-2">
        <p className="text-[11px] uppercase tracking-wide text-stone-600">
          Kanıt
        </p>
        <p className="mt-0.5 text-sm text-stone-300">
          {task.proof || <span className="text-stone-600">Kanıt yazmamış.</span>}
        </p>
      </div>

      {state.error && (
        <p className="rounded-xl border border-red-900 bg-red-950/60 px-3 py-2 text-xs text-red-300">
          {state.error}
        </p>
      )}

      {!redAcik ? (
        <div className="flex gap-2">
          <form action={formAction} className="flex flex-1">
            <input type="hidden" name="taskId" value={task.id} />
            <input type="hidden" name="approve" value="true" />
            <Gonder etiket="Onayla" sinif="btn-onay" />
          </form>
          <button className="btn-red flex-1" onClick={() => setRedAcik(true)}>
            Reddet
          </button>
        </div>
      ) : (
        <form action={formAction} className="space-y-2">
          <input type="hidden" name="taskId" value={task.id} />
          <input type="hidden" name="approve" value="false" />
          <input
            className="girdi"
            name="reason"
            placeholder="Neden reddediyorsun?"
            maxLength={200}
            autoFocus
          />
          <div className="flex gap-2">
            <Gonder etiket="Reddet" sinif="btn-red" />
            <button
              type="button"
              className="btn-sessiz"
              onClick={() => setRedAcik(false)}
            >
              Vazgeç
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
