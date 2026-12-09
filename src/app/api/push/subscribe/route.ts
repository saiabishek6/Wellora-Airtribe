import { z } from "zod";
import { currentUserId, supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

const Sub = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(300), auth: z.string().min(8).max(100) }),
});

/** Save this browser's push subscription for the signed-in person. */
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorised" }, { status: 401 });
  const parsed = Sub.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400 });
  const sb = await supabaseServer();
  // One row per endpoint. A browser that re-subscribes, or a shared phone where
  // someone else signs in, takes the endpoint over.
  await supabaseAdmin().from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint);
  const { error } = await sb.from("push_subscriptions").insert({
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
    user_agent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
  if (error) return Response.json({ error: "not_saved", message: error.message }, { status: 500 });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorised" }, { status: 401 });
  const { endpoint } = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (!endpoint) return Response.json({ error: "invalid_body" }, { status: 400 });
  const sb = await supabaseServer();
  await sb.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return Response.json({ ok: true });
}
