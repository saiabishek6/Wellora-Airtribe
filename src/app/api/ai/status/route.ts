import { connection } from "next/server";
import { aiConnected, MODELS } from "@/lib/ai";

/** Lets screens say up front whether Claude is connected, without calling it. Read per request, so a key added later is seen. */
export async function GET() {
  await connection();
  return Response.json({ connected: aiConnected(), models: MODELS });
}
