import { GirisFormu } from "./GirisFormu";

export const dynamic = "force-dynamic";

export default function GirisSayfasi() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <div className="mb-8 text-center">
        <div className="mb-3 text-5xl">🌯</div>
        <h1 className="text-2xl font-black tracking-tight">
          Mutlu <span className="text-kebab-500">Kapışması</span>
        </h1>
        <p className="mt-2 text-sm text-stone-500">
          Haftanın sonunda başarı oranı düşük olan döner ısmarlar.
        </p>
      </div>

      <GirisFormu />

      <p className="mt-6 text-center text-xs text-stone-600">
        Kapalı devre. Sadece iki kişilik.
      </p>
    </div>
  );
}
