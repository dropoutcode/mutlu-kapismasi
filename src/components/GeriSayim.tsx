"use client";

import { useEffect, useState } from "react";
import { kalanSure } from "@/lib/format";

/**
 * Sunucuda ilk değeri basıp istemcide saniye saniye tazeliyoruz;
 * böylece hydration uyuşmazlığı olmadan canlı geri sayım oluyor.
 */
export function GeriSayim({
  hedef,
  bitince,
}: {
  hedef: string;
  bitince: string;
}) {
  const [metin, setMetin] = useState(() => kalanSure(hedef));

  useEffect(() => {
    setMetin(kalanSure(hedef));
    const id = setInterval(() => setMetin(kalanSure(hedef)), 30_000);
    return () => clearInterval(id);
  }, [hedef]);

  return <>{metin ?? bitince}</>;
}
