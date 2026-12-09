import { aiConnected, MODELS } from "@/lib/ai";

/** Lets screens say up front whether Claude is connected, without calling it. */
export async function GET() {
  return Response.json({ connected: aiConnected(), models: MODELS });
}
