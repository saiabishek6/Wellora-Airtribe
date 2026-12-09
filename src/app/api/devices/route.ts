import { z } from "zod";
import { currentUserId } from "@/lib/supabase/server";
import { createDevice } from "@/lib/server/devices";

const Body = z.object({
  device_type: z.enum(["watch", "cgm", "bp_cuff", "phone", "scale"]),
  provider: z.enum(["healthkit", "health_connect", "dexcom", "libre", "bridge"]).default("bridge"),
  label: z.string().trim().min(2).max(60),
});

/** Issues an ingest key for a device or bridge app. The key is returned once and stored only as a hash. */
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorised" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_body", issues: parsed.error.issues }, { status: 400 });
  const { id, key } = await createDevice(userId, parsed.data.provider, parsed.data.device_type, parsed.data.label);
  return Response.json({ id, key, endpoint: "/api/readings" });
}
