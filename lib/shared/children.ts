// Platform-neutral types and helpers shared by the web app (and future native apps).

export type ChildRole = "owner" | "caregiver" | "viewer";

export type ChildSummary = {
  id: string;
  nickname: string;
  avatar: string | null;
  ai_insights_enabled: boolean;
  role: ChildRole;
};

export type ChildMedication = {
  id: string;
  key: string;
  label: string;
  default_unit: string;
  sort_order: number;
  is_active: boolean;
};

export type ChildTrigger = {
  id: string;
  label: string;
  color: string | null;
  sort_order: number;
  is_active: boolean;
};

export const roleLabels: Record<ChildRole, string> = {
  owner: "Owner",
  caregiver: "Caregiver",
  viewer: "Viewer",
};

export const roleDescriptions: Record<ChildRole, string> = {
  owner: "Full access, manages caregivers and can delete the child",
  caregiver: "Can log and edit data",
  viewer: "Read-only",
};

export const canEditRole = (role: ChildRole | null | undefined) =>
  role === "owner" || role === "caregiver";

export const childAvatarOptions = ["🙂", "🦁", "🐻", "🐯", "🦊", "🐼", "🐨", "🐸", "🦄", "🚀", "⭐", "🌈"];

/** UI-only starter ideas for new profiles. Not inserted automatically. */
export const EXAMPLE_TRIGGERS = [
  "Sensory overload",
  "Transition / routine change",
  "Hunger",
  "Fatigue",
  "Loud noise",
  "Waiting",
  "Sibling conflict",
  "Screen time ending",
  "Communication frustration",
  "Crowded places",
  "No Clue",
] as const;

/** UI-only starter ideas for new profiles. Not inserted automatically. */
export const EXAMPLE_MEDICATIONS = [
  { label: "Melatonin", unit: "mg" },
  { label: "Omega-3", unit: "ml" },
  { label: "Multivitamin", unit: "tablets" },
  { label: "Probiotic", unit: "gummies" },
  { label: "Magnesium", unit: "mg" },
] as const;

const TRIGGER_PALETTE = [
  "#3b82f6",
  "#22c55e",
  "#8b5cf6",
  "#f97316",
  "#64748b",
  "#ec4899",
  "#f59e0b",
  "#14b8a6",
  "#ef4444",
  "#06b6d4",
  "#84cc16",
  "#a855f7",
];

/** Saved color if set, otherwise a stable palette color derived from the label. */
export const colorForTrigger = (label: string, savedColor?: string | null) => {
  if (savedColor) return savedColor;
  let hash = 0;
  for (const character of label.toLowerCase()) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return TRIGGER_PALETTE[hash % TRIGGER_PALETTE.length];
};

/** Turns a medication name into a stable key, e.g. "Speak+D Omega-3" -> "speak_d_omega_3". */
export const medicationKeyFromLabel = (label: string) =>
  label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

export const getTorontoDateString = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(date);
