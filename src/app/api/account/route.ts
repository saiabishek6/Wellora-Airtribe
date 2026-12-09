import { currentUserId, supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

/**
 * Deletes the signed-in person's account and everything in it: meal photos first,
 * then the auth user (every table cascades from auth.users). Requires { confirm: "DELETE" }.
 */
export async function DELETE(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorised" }, { status: 401 });
  const { confirm } = (await req.json().catch(() => ({}))) as { confirm?: string };
  if (confirm !== "DELETE") return Response.json({ error: "confirm_required", message: 'Type DELETE to confirm.' }, { status: 400 });

  const admin = supabaseAdmin();
  for (;;) {
    const { data: files } = await admin.storage.from("meal-photos").list(userId, { limit: 100 });
    if (!files?.length) break;
    await admin.storage.from("meal-photos").remove(files.map((f) => `${userId}/${f.name}`));
    if (files.length < 100) break;
  }
  const sb = await supabaseServer();
  await sb.auth.signOut({ scope: "global" });
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return Response.json({ error: "not_deleted", message: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
