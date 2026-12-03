import { NextResponse } from "next/server";
import { analyzePatterns } from "@/lib/ai/analyze-patterns";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const maxDuration = 60;

// The app has no user accounts, so this endpoint is reachable by anyone who
// knows the URL. The cooldown caps how often it can spend Gemini credits.
const MANUAL_COOLDOWN_MINUTES = 10;

export async function POST() {
  try {
    const { data: latest, error: latestError } = await getSupabaseAdmin()
      .from("ai_insights")
      .select("created_at")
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

    const result = await analyzePatterns({ triggerSource: "manual" });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[api/analyze-patterns]", error);
    return NextResponse.json(
      { status: "error", error: error instanceof Error ? error.message : "Analysis failed" },
      { status: 500 },
    );
  }
}
