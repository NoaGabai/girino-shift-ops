import { createClient } from "@/lib/supabase/server";
import { processShift } from "@/lib/process-shift";

// Voice transcription + two agents can take a while.
export const maxDuration = 120;

export async function POST(_req: Request, ctx: RouteContext<"/api/shifts/[id]/process">) {
  const { id } = await ctx.params;
  // Only someone who can see this shift (their own restaurant, by RLS) may process it.
  const supabase = await createClient();
  const { data: shift } = await supabase.from("shifts").select("id").eq("id", id).maybeSingle();
  if (!shift) return Response.json({ error: "not found" }, { status: 404 });

  try {
    const result = await processShift(id);
    return Response.json(result);
  } catch (e) {
    console.error("processShift failed", id, e);
    return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
