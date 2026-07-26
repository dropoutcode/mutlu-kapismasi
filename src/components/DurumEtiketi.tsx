import { STATUS_LABEL, type TaskStatus } from "@/lib/types";

const RENK: Record<TaskStatus, string> = {
  acik: "bg-stone-800 text-stone-400",
  onay_bekliyor: "bg-amber-950 text-amber-300",
  onaylandi: "bg-emerald-950 text-emerald-300",
  reddedildi: "bg-red-950 text-red-300",
};

export function DurumEtiketi({ durum }: { durum: TaskStatus }) {
  return <span className={`etiket ${RENK[durum]}`}>{STATUS_LABEL[durum]}</span>;
}
