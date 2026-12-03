import { z } from "zod";

export const insightCategories = [
  "sleep",
  "mood",
  "outbursts",
  "appetite",
  "medication",
  "routine",
  "sensory",
  "other",
] as const;

export const insightConfidenceLevels = ["high", "medium", "low"] as const;

export const insightSchema = z.object({
  title: z.string().describe("Short headline for the pattern, max ~8 words."),
  category: z.enum(insightCategories),
  pattern_description: z
    .string()
    .describe(
      "What was observed, citing specific dates and values from the logs (e.g. 'Sleep was 2/5 on Nov 12 and Nov 19; outbursts followed on Nov 13 and Nov 20').",
    ),
  suspected_trigger: z
    .string()
    .describe("The likely contributing factor, including any lag (same day, next day, 2 days later)."),
  confidence: z
    .enum(insightConfidenceLevels)
    .describe(
      "high = repeated 3+ times with few counterexamples; medium = 2-3 occurrences or mixed; low = suggestive only.",
    ),
  actionable_tip: z
    .string()
    .describe("One practical, non-medical step a parent could try at home."),
});

export const analysisSchema = z.object({
  analysis_summary: z
    .string()
    .describe("2-3 sentence plain-language overview of the period for a parent."),
  insights: z
    .array(insightSchema)
    .describe("Between 1 and 6 insights, strongest first."),
});

export type Insight = z.infer<typeof insightSchema>;
export type InsightConfidence = (typeof insightConfidenceLevels)[number];

export type AiInsightRecord = {
  id: string;
  created_at: string;
  date_range_start: string;
  date_range_end: string;
  analysis_summary: string;
  insights: Insight[];
  model: string | null;
  trigger_source: "manual" | "cron";
};
