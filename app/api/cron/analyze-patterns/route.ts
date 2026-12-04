import { NextResponse } from "next/server";
import { analyzePatterns } from "@/lib/ai/analyze-patterns";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const maxDuration = 60;

// Each analysis can take up to ~50s, so stop starting new ones well before maxDuration.
const TIME_BUDGET_MS = 45_000;
const REANALYZE_AFTER_HOURS = 20;
const RECENT_LOG_DAYS = 7;

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = Date.now();
  const supabase = getSupabaseAdmin();

  try {
    const recentLogStart = new Date(Date.now() - RECENT_LOG_DAYS * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const reanalyzeCutoff = new Date(Date.now() - REANALYZE_AFTER_HOURS * 3_600_000).toISOString();

    const [{ data: children, error: childrenError }, { data: recentLogs, error: logsError }, { data: recentInsights, error: insightsError }] =
      await Promise.all([
        supabase.from("children").select("id").eq("ai_insights_enabled", true),
        supabase.from("daily_logs").select("child_id").gte("log_date", recentLogStart),
        supabase.from("ai_insights").select("child_id").gte("created_at", reanalyzeCutoff),
      ]);

    const loadError = childrenError ?? logsError ?? insightsError;
    if (loadError) throw new Error(loadError.message);

    const activeChildIds = new Set((recentLogs ?? []).map((row) => row.child_id));
    const recentlyAnalyzed = new Set((recentInsights ?? []).map((row) => row.child_id));
    const queue = (children ?? [])
      .map((child) => child.id)
      .filter((id) => activeChildIds.has(id) && !recentlyAnalyzed.has(id));

    const results: { childId: string; status: string; error?: string }[] = [];
    for (const childId of queue) {
      if (Date.now() - startedAt > TIME_BUDGET_MS) break;
      try {
        const result = await analyzePatterns({ childId, triggerSource: "cron" });
        results.push({ childId, status: result.status });
      } catch (error) {
        console.error("[cron/analyze-patterns]", childId, error);
        results.push({
          childId,
          status: "error",
          error: error instanceof Error ? error.message : "Analysis failed",
        });
      }
    }

    return NextResponse.json({
      queued: queue.length,
      processed: results.length,
      deferred: queue.length - results.length,
      results,
    });
  } catch (error) {
    console.error("[cron/analyze-patterns]", error);
    return NextResponse.json(
      { status: "error", error: error instanceof Error ? error.message : "Analysis failed" },
      { status: 500 },
    );
  }
}
