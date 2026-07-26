"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { borcOde, type ActionState } from "@/app/actions";

function Buton({ odendi }: { odendi: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      className={odendi ? "btn-sessiz text-xs" : "btn-onay text-xs"}
      disabled={pending}
    >
      {pending ? "…" : odendi ? "Geri al" : "Ödendi işaretle"}
    </button>
  );
}

export function BorcButonu({
  debtId,
  odendi,
}: {
  debtId: string;
  odendi: boolean;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    borcOde,
    {}
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="debtId" value={debtId} />
      <input type="hidden" name="paid" value={odendi ? "false" : "true"} />
      <Buton odendi={odendi} />
      {state.error && (
        <p className="mt-1 text-xs text-red-400">{state.error}</p>
      )}
    </form>
  );
}
