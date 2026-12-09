import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/server";

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** Creates a device for a user and returns its ingest key. The key is shown once; only its hash is stored. */
export async function createDevice(userId: string, provider: string, deviceType: string, label: string) {
  const key = `wlr_dev_${randomBytes(24).toString("base64url")}`;
  const { data, error } = await supabaseAdmin()
    .from("devices")
    .insert({ user_id: userId, provider, device_type: deviceType, label, ingest_key_hash: hashKey(key) })
    .select("id")
    .single();
  if (error) throw error;
  return { id: data.id as string, key };
}

export async function deviceForKey(key: string) {
  const { data } = await supabaseAdmin()
    .from("devices")
    .select("id, user_id, provider")
    .eq("ingest_key_hash", hashKey(key))
    .maybeSingle();
  return data as { id: string; user_id: string; provider: string } | null;
}
