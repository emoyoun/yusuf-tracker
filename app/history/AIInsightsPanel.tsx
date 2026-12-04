"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { AiInsightRecord, InsightConfidence } from "@/lib/ai/insight-schema";
import { useActiveChild } from "../ChildProvider";

type AnalyzeResponse =
  | { status: "created"; insight: AiInsightRecord }
  | { status: "skipped"; reason: string; daysLogged: number }
  | { status: "cooldown" | "error"; error: string };

const confidenceStyles: Record<InsightConfidence, string> = {
  high: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  medium: "bg-amber-50 text-amber-700 ring-amber-200",
  low: "bg-gray-100 text-gray-600 ring-gray-200",
};

const formatTimestamp = (value: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${value}T00:00:00Z`),
  );

const Spinner = () => (
  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z" />
  </svg>
);

export default function AIInsightsPanel() {
  const { child, canEdit, isOwner } = useActiveChild();
  const [latest, setLatest] = useState<AiInsightRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadLatest = useCallback(async () => {
    if (!supabase) {
      setError("Supabase is not configured.");
      setLoading(false);
      return;
    }

    const { data, error: fetchError } = await supabase
      .from("ai_insights")
      .select("*")
      .eq("child_id", child.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setLatest((data as AiInsightRecord | null) ?? null);
    }
    setLoading(false);
  }, [child.id]);

  useEffect(() => {
    void loadLatest();
  }, [loadLatest]);

  const runAnalysis = async () => {
    setRunning(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/analyze-patterns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ childId: child.id }),
      });
      const body = (await response.json().catch(() => null)) as AnalyzeResponse | null;

      if (!body) {
        setError(`Analysis failed (HTTP ${response.status}).`);
      } else if (body.status === "created") {
        setLatest(body.insight);
      } else if (body.status === "skipped") {
        setNotice(body.reason);
      } else {
        setError(body.error);
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">AI Pattern Insights</h2>
          <p className="mt-1 text-sm text-gray-600">
            {latest
              ? `Last analyzed ${formatTimestamp(latest.created_at)} · logs from ${formatDate(latest.date_range_start)} to ${formatDate(latest.date_range_end)}`
              : "Looks for same-day and delayed patterns across the last 30 days of logs."}
          </p>
        </div>
        {child.ai_insights_enabled && canEdit && (
          <button
            type="button"
            onClick={() => void runAnalysis()}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {running && <Spinner />}
            {running ? "Analyzing..." : "Run Analysis Now"}
          </button>
        )}
      </div>

      {!child.ai_insights_enabled && (
        <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-gray-700">
          AI insights are off for {child.nickname}. When turned on, recent logs are sent to Google
          Gemini (without names or emails) to look for patterns.{" "}
          {isOwner ? (
            <Link href="/settings#child-profile" className="font-medium text-slate-900 underline">
              Turn on in Settings
            </Link>
          ) : (
            "Ask an owner to turn them on."
          )}
        </p>
      )}

      {running && (
        <p className="mt-3 text-sm text-gray-600">
          Reviewing the last 30 days of logs. This usually takes 10-30 seconds.
        </p>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {notice && <p className="mt-3 text-sm text-amber-700">{notice}</p>}

      {loading ? (
        <p className="mt-4 text-sm text-gray-600">Loading insights...</p>
      ) : !latest ? (
        !running &&
        child.ai_insights_enabled && (
          <p className="mt-4 text-sm text-gray-600">
            No analysis yet. Run one now, or wait for the daily automatic analysis.
          </p>
        )
      ) : (
        <div className="mt-4 space-y-4">
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-gray-800">
            {latest.analysis_summary}
          </p>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {latest.insights.map((insight, index) => (
              <article
                key={`${latest.id}-${index}`}
                className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                      {insight.category}
                    </p>
                    <h3 className="text-sm font-semibold text-gray-900">{insight.title}</h3>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium capitalize ring-1 ${confidenceStyles[insight.confidence] ?? confidenceStyles.low}`}
                  >
                    {insight.confidence} confidence
                  </span>
                </div>

                <p className="text-sm text-gray-700">{insight.pattern_description}</p>

                <p className="text-sm text-gray-700">
                  <span className="font-medium text-gray-900">Suspected trigger: </span>
                  {insight.suspected_trigger}
                </p>

                <p className="mt-auto rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
                  <span className="font-medium">Try this: </span>
                  {insight.actionable_tip}
                </p>
              </article>
            ))}
          </div>

          <p className="text-xs text-gray-500">
            AI-generated observations, not medical advice. Discuss medication-related patterns
            with {child.nickname}&apos;s doctor.
          </p>
        </div>
      )}
    </section>
  );
}
