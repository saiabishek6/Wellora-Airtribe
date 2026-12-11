import "server-only";
import { supabaseServer } from "@/lib/supabase/server";

/** Admin access is an allow-list of verified sign-in emails, set in ADMIN_EMAILS (comma-separated). */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/** The signed-in admin, or null. Reads the verified JWT, never user-editable metadata. */
export async function currentAdmin(): Promise<{ id: string; email: string } | null> {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getClaims();
  const id = data?.claims?.sub as string | undefined;
  const email = (data?.claims?.email as string | undefined)?.toLowerCase();
  if (!id || !email) return null;
  return adminEmails().includes(email) ? { id, email } : null;
}
