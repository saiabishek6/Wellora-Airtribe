"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/server";
import { currentAdmin } from "@/lib/server/admin";

const back = (q: string) => redirect(`/app/admin?${q}#rules`);

/** Edit a rule's value. Safety thresholds ("all" rows) live in the rules engine code and are not editable here. */
export async function saveRuleValue(form: FormData) {
  if (!(await currentAdmin())) back("error=not_admin");
  const id = String(form.get("id") ?? "");
  let value: unknown;
  try {
    value = JSON.parse(String(form.get("value") ?? ""));
  } catch {
    return back("error=invalid_json");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return back("error=invalid_json");
  const admin = supabaseAdmin();
  const { data: row } = await admin.from("condition_rules").select("condition").eq("id", id).single();
  if (!row) return back("error=not_found");
  if (row.condition === "all") return back("error=locked");
  // Any change to a rule's value needs a fresh doctor sign-off.
  const { error } = await admin.from("condition_rules").update({ value, approved_by: null, approved_on: null }).eq("id", id);
  if (error) return back("error=save_failed");
  revalidatePath("/app/admin");
  back("saved=value");
}

/** Record or clear a doctor's sign-off on a rule. */
export async function setApproval(form: FormData) {
  if (!(await currentAdmin())) back("error=not_admin");
  const id = String(form.get("id") ?? "");
  const clear = form.get("clear") === "1";
  const doctor = String(form.get("approved_by") ?? "").trim().slice(0, 120);
  const date = String(form.get("approved_on") ?? "");
  if (!clear && (!doctor || !/^\d{4}-\d{2}-\d{2}$/.test(date))) return back("error=approval_incomplete");
  const { error } = await supabaseAdmin().from("condition_rules")
    .update(clear ? { approved_by: null, approved_on: null } : { approved_by: doctor, approved_on: date })
    .eq("id", id);
  if (error) return back("error=save_failed");
  revalidatePath("/app/admin");
  back(clear ? "saved=pending" : "saved=approved");
}
