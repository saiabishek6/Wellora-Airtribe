import { currentAdmin } from "@/lib/server/admin";

/** Tells the Me screen whether to show the admin console link. */
export async function GET() {
  return Response.json({ admin: Boolean(await currentAdmin()) });
}
