export type TaskStatus = "acik" | "onay_bekliyor" | "onaylandi" | "reddedildi";

export type Profile = {
  id: string;
  display_name: string;
  avatar_emoji: string;
  created_at: string;
};

export type Season = {
  id: string;
  week_start: string;
  starts_at: string;
  ends_at: string;
  add_until: string;
  stake: number;
  status: "aktif" | "kapandi";
  winner_id: string | null;
  closed_at: string | null;
  created_at: string;
};

export type Task = {
  id: string;
  season_id: string;
  owner_id: string;
  title: string;
  note: string | null;
  points: number;
  status: TaskStatus;
  proof: string | null;
  reject_reason: string | null;
  objection_count: number;
  created_at: string;
  submitted_at: string | null;
  resolved_at: string | null;
};

export type DonerDebt = {
  id: string;
  season_id: string;
  debtor_id: string;
  amount: number;
  paid: boolean;
  paid_at: string | null;
  created_at: string;
};

/** Bir oyuncunun tek sezondaki karnesi. */
export type Score = {
  profile: Profile;
  totalPoints: number;
  approvedPoints: number;
  pendingPoints: number;
  ratio: number;
  taskCount: number;
  doneCount: number;
};

export const PUAN_BUTCESI = 100;
export const ITIRAZ_HAKKI = 1;

export const STATUS_LABEL: Record<TaskStatus, string> = {
  acik: "Açık",
  onay_bekliyor: "Onay bekliyor",
  onaylandi: "Onaylandı",
  reddedildi: "Reddedildi",
};
