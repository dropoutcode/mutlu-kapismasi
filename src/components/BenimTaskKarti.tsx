"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { DurumEtiketi } from "@/components/DurumEtiketi";
import { taskBitirdim, taskSil, type ActionState } from "@/app/actions";
import { ITIRAZ_HAKKI, type Task } from "@/lib/types";

function GonderButonu({ etiket }: { etiket: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn-ana flex-1" disabled={pending}>
      {pending ? "Gönderiliyor…" : etiket}
    </button>
  );
}

function SilButonu() {
  const { pending } = useFormStatus();
  return (
    <button className="btn-sessiz px-3 text-stone-500" disabled={pending}>
      {pending ? "…" : "Sil"}
    </button>
  );
}

export function BenimTaskKarti({
  task,
  silinebilir,
  sezonAktif,
}: {
  task: Task;
  silinebilir: boolean;
  sezonAktif: boolean;
}) {
  const [acik, setAcik] = useState(false);
  const [bitirState, bitirAction] = useActionState<ActionState, FormData>(
    taskBitirdim,
    {}
  );
  const [silState, silAction] = useActionState<ActionState, FormData>(
    taskSil,
    {}
  );

  const itirazKaldi = task.objection_count < ITIRAZ_HAKKI;
  const gonderilebilir =
    sezonAktif &&
    (task.status === "acik" ||
      (task.status === "reddedildi" && itirazKaldi));
  const itirazMi = task.status === "reddedildi";

  return (
    <div className="kart space-y-2">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <p
            className={`font-semibold leading-snug ${
              task.status === "onaylandi"
                ? "text-stone-500 line-through"
                : "text-stone-100"
            }`}
          >
            {task.title}
          </p>
          {task.note && (
            <p className="mt-0.5 text-xs text-stone-500">{task.note}</p>
          )}
        </div>
        <span className="shrink-0 rounded-lg bg-stone-800 px-2 py-1 text-xs font-bold tabular-nums text-kebab-400">
          {task.points}p
        </span>
      </div>

      <div className="flex items-center gap-2">
        <DurumEtiketi durum={task.status} />
        {task.objection_count > 0 && (
          <span className="etiket bg-stone-800 text-stone-400">
            {task.objection_count}. itiraz
          </span>
        )}
      </div>

      {task.status === "reddedildi" && (
        <p className="rounded-xl border border-red-900/60 bg-red-950/40 px-3 py-2 text-xs text-red-300">
          <span className="font-semibold">Red gerekçesi: </span>
          {task.reject_reason || "Gerekçe yazmamış."}
          {!itirazKaldi && (
            <span className="mt-1 block text-red-400/80">
              İtiraz hakkın bitti, bu task kapandı.
            </span>
          )}
        </p>
      )}

      {(bitirState.error || silState.error) && (
        <p className="rounded-xl border border-red-900 bg-red-950/60 px-3 py-2 text-xs text-red-300">
          {bitirState.error || silState.error}
        </p>
      )}

      {gonderilebilir && !acik && (
        <div className="flex gap-2">
          <button className="btn-ana flex-1" onClick={() => setAcik(true)}>
            {itirazMi ? "İtiraz et" : "Bitirdim"}
          </button>
          {silinebilir && (
            <form action={silAction}>
              <input type="hidden" name="taskId" value={task.id} />
              <SilButonu />
            </form>
          )}
        </div>
      )}

      {gonderilebilir && acik && (
        <form action={bitirAction} className="space-y-2">
          <input type="hidden" name="taskId" value={task.id} />
          <input
            className="girdi"
            name="proof"
            placeholder={
              itirazMi
                ? "Neden haklısın? Kanıtını yaz."
                : "Kanıt / not (opsiyonel)"
            }
            maxLength={300}
            autoFocus
          />
          <div className="flex gap-2">
            <GonderButonu etiket={itirazMi ? "İtirazı gönder" : "Onaya gönder"} />
            <button
              type="button"
              className="btn-sessiz"
              onClick={() => setAcik(false)}
            >
              Vazgeç
            </button>
          </div>
        </form>
      )}

      {task.status === "onay_bekliyor" && (
        <p className="text-xs text-amber-400/80">
          Rakipte. Onaylayana kadar puan sayılmıyor.
        </p>
      )}
    </div>
  );
}
