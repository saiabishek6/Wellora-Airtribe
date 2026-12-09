import { pushToUser } from "@/lib/server/push";
import { currentUserId } from "@/lib/supabase/server";

/** Sends one test reminder to the signed-in person's devices. */
export async function POST() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorised" }, { status: 401 });
  try {
    const r = await pushToUser(userId, { title: "Wellora", body: "Reminders are on. This is how they will look.", url: "/app/reminders", tag: "test" });
    return Response.json(r);
  } catch (e) {
    return Response.json({ error: "push_not_configured", message: e instanceof Error ? e.message : "Push failed" }, { status: 503 });
  }
}
