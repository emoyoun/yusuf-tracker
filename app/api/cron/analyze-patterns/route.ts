import { NextResponse } from "next/server";
import { analyzePatterns } from "@/lib/ai/analyze-patterns";

export const maxDuration = 60;

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await analyzePatterns({ triggerSource: "cron" });
    return NextResponse.json(
      result.status === "created"
        ? { status: "created", id: result.insight.id }
        : result,
    );
  } catch (error) {
    console.error("[cron/analyze-patterns]", error);
    return NextResponse.json(
      { status: "error", error: error instanceof Error ? error.message : "Analysis failed" },
      { status: 500 },
    );
  }
}
