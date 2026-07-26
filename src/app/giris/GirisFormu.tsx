"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { girisYap, type ActionState } from "@/app/actions";

function Buton() {
  const { pending } = useFormStatus();
  return (
    <button className="btn-ana w-full" disabled={pending}>
      {pending ? "Giriliyor…" : "Gir"}
    </button>
  );
}

export function GirisFormu() {
  const [state, formAction] = useActionState<ActionState, FormData>(girisYap, {});

  return (
    <form action={formAction} className="space-y-3">
      <input
        className="girdi"
        type="email"
        name="email"
        placeholder="E-posta"
        autoComplete="email"
        required
      />
      <input
        className="girdi"
        type="password"
        name="password"
        placeholder="Şifre"
        autoComplete="current-password"
        required
      />
      {state.error && (
        <p className="rounded-xl border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300">
          {state.error}
        </p>
      )}
      <Buton />
    </form>
  );
}
