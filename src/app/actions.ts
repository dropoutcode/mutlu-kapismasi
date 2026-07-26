"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { error?: string; ok?: string };

function refreshAll() {
  revalidatePath("/");
  revalidatePath("/tasklarim");
  revalidatePath("/rakip");
  revalidatePath("/gecmis");
}

export async function girisYap(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "E-posta ve şifre lazım." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: "Giriş olmadı: e-posta ya da şifre yanlış." };
  }

  refreshAll();
  redirect("/");
}

export async function cikisYap() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  refreshAll();
  redirect("/giris");
}

export async function taskEkle(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const title = String(formData.get("title") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  const points = Number(formData.get("points"));

  if (!title) return { error: "Task başlığı boş olamaz." };
  if (!Number.isInteger(points) || points < 1 || points > 100) {
    return { error: "Puan 1 ile 100 arasında bir tam sayı olmalı." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_task", {
    p_title: title,
    p_points: points,
    p_note: note || null,
  });

  if (error) return { error: error.message };

  refreshAll();
  return { ok: `"${title}" eklendi.` };
}

export async function taskBitirdim(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const taskId = String(formData.get("taskId") ?? "");
  const proof = String(formData.get("proof") ?? "").trim();

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_task", {
    p_task_id: taskId,
    p_proof: proof || null,
  });

  if (error) return { error: error.message };

  refreshAll();
  return { ok: "Onaya gönderildi. Top rakipte." };
}

export async function taskSil(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const taskId = String(formData.get("taskId") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_task", { p_task_id: taskId });

  if (error) return { error: error.message };

  refreshAll();
  return { ok: "Task silindi." };
}

export async function taskDegerlendir(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const taskId = String(formData.get("taskId") ?? "");
  const approve = String(formData.get("approve")) === "true";
  const reason = String(formData.get("reason") ?? "").trim();

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_task", {
    p_task_id: taskId,
    p_approve: approve,
    p_reason: reason || null,
  });

  if (error) return { error: error.message };

  refreshAll();
  return { ok: approve ? "Onayladın." : "Reddettin." };
}

export async function borcOde(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const debtId = String(formData.get("debtId") ?? "");
  const paid = String(formData.get("paid")) === "true";

  const supabase = await createClient();
  const { error } = await supabase.rpc("pay_debt", {
    p_debt_id: debtId,
    p_paid: paid,
  });

  if (error) return { error: error.message };

  refreshAll();
  return { ok: paid ? "Döner ödendi olarak işaretlendi." : "Geri alındı." };
}
