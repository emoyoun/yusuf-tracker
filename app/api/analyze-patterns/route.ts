import { NextResponse } from "next/server";
import { analyzePatterns } from "@/lib/ai/analyze-patterns";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getRequestUser } from "@/lib/supabase-server";

export const maxDuration = 60;

// Caps how often one child's analysis can spend Gemini credits.
const MANUAL_COOLDOWN_MINUTES = 10;

const errorResponse = (status: number, error: string) =>
  NextResponse.json({ status: "error", error }, { status });

export async function POST(request: Request) {
  const auth = await getRequestUser(request);
  if (!auth) return errorResponse(401, "Please sign in again.");

  const body = (await request.json().catch(() => null)) as { childId?: unknown } | null;
  const childId = typeof body?.childId === "string" ? body.childId : null;
  if (!childId) return errorResponse(400, "Missing childId.");

  try {
    const [{ data: membership }, { data: child }] = await Promise.all([
      auth.supabase
        .from("child_members")
        .select("role")
        .eq("child_id", childId)
        .eq("user_id", auth.user.id)
        .maybeSingle(),
      auth.supabase
        .from("children")
        .select("ai_insights_enabled")
        .eq("id", childId)
        .maybeSingle(),
    ]);

    if (!membership || !child) return errorResponse(404, "Child not found.");
    if (membership.role === "viewer") {
      return errorResponse(403, "Viewers can read insights but cannot run a new analysis.");
    }
    if (!child.ai_insights_enabled) {
      return errorResponse(403, "AI insights are turned off for this child. An owner can turn them on in Settings.");
    }

    const { data: latest, error: latestError } = await getSupabaseAdmin()
      .from("ai_insights")
      .select("created_at")
      .eq("child_id", childId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestError) throw new Error(latestError.message);

    if (latest) {
      const elapsedMs = Date.now() - new Date(latest.created_at).getTime();
      const remainingMs = MANUAL_COOLDOWN_MINUTES * 60_000 - elapsedMs;
      if (remainingMs > 0) {
        const minutes = Math.ceil(remainingMs / 60_000);
        return NextResponse.json(
          {
            status: "cooldown",
            error: `An analysis just ran. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
          },
          { status: 429 },
        );
      }
    }

    const result = await analyzePatterns({ childId, triggerSource: "manual" });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[api/analyze-patterns]", error);
    return errorResponse(500, error instanceof Error ? error.message : "Analysis failed");
  }
}
