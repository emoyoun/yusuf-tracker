"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useActiveChild } from "./ChildProvider";
import TriggerSelect from "./TriggerSelect";

type MoodOption = "" | "Calm" | "Happy" | "Irritable" | "Energetic";
type StoredMoodOption = Exclude<MoodOption, ""> | "Outburst";
type AppetiteOption = "" | "Low" | "Normal" | "High";
type DoseTimeOfDay = "morning" | "evening";
type MedicationState = Record<string, boolean>;

type DoseSnapshotEntry = {
  taken: boolean;
  dose_value: number | null;
  dose_unit: string | null;
  change_id: string | null;
};
type DoseSnapshot = Record<string, DoseSnapshotEntry>;

type DoseChangeRecord = {
  id: string;
  med_key: string;
  time_of_day: DoseTimeOfDay;
  is_active: boolean;
  dose_value: number | null;
  dose_unit: string | null;
  effective_date: string;
  changed_at: string;
  notes: string | null;
};

type ActiveDoseMap = Partial<
  Record<
    `${DoseTimeOfDay}:${string}`,
    Pick<DoseChangeRecord, "id" | "dose_value" | "dose_unit" | "effective_date">
  >
>;

type DailyLogRecord = {
  log_date: string;
  sleep_quality: number | null;
  morning_mood: StoredMoodOption | null;
  morning_had_outburst: boolean;
  morning_outburst_minutes: number | null;
  morning_outburst_time: string | null;
  morning_outburst_trigger: string | null;
  morning_appetite: Exclude<AppetiteOption, ""> | null;
  morning_meds: MedicationState | null;
  morning_doses: DoseSnapshot | null;
  evening_mood: StoredMoodOption | null;
  evening_had_outburst: boolean;
  evening_outburst_minutes: number | null;
  evening_outburst_time: string | null;
  evening_outburst_trigger: string | null;
  evening_appetite: Exclude<AppetiteOption, ""> | null;
  evening_meds: MedicationState | null;
  evening_doses: DoseSnapshot | null;
  notes: string | null;
};

type DailyOutburstRow = {
  id: string;
  log_date: string;
  period: "morning" | "evening";
  occurrence_order: number;
  outburst_time: string | null;
  outburst_minutes: number | null;
  outburst_trigger: string | null;
};

type OutburstEntry = {
  localId: string;
  time: string;
  duration: string;
  trigger: string;
};

const DAILY_LOG_COLUMNS =
  "log_date, sleep_quality, morning_mood, morning_had_outburst, morning_outburst_minutes, morning_outburst_time, morning_outburst_trigger, morning_appetite, morning_meds, morning_doses, evening_mood, evening_had_outburst, evening_outburst_minutes, evening_outburst_time, evening_outburst_trigger, evening_appetite, evening_meds, evening_doses, notes";
const OUTBURST_COLUMNS =
  "id, log_date, period, occurrence_order, outburst_time, outburst_minutes, outburst_trigger";

const outburstTimeOptions = Array.from({ length: 48 }, (_, index) => {
  const hour = Math.floor(index / 2);
  const minute = index % 2 === 0 ? "00" : "30";
  return `${hour.toString().padStart(2, "0")}:${minute}`;
});

const createOutburstEntry = (): OutburstEntry => ({
  localId:
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  time: "",
  duration: "",
  trigger: "",
});

const getTorontoOffset = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    timeZoneName: "shortOffset",
  }).formatToParts(new Date());
  const timezonePart = parts.find((part) => part.type === "timeZoneName")?.value;

  if (!timezonePart) return "-05:00";

  const offsetMatch = timezonePart.match(/GMT([+-]\d{1,2})(?::(\d{2}))?/);
  if (!offsetMatch) return "-05:00";

  const signAndHour = offsetMatch[1];
  const sign = signAndHour.startsWith("-") ? "-" : "+";
  const hours = signAndHour.replace(/[+-]/, "").padStart(2, "0");
  const minutes = offsetMatch[2] ?? "00";

  return `${sign}${hours}:${minutes}`;
};

const toTorontoTimeWithOffset = (time: string) => {
  if (!time) return null;
  return `${time}:00${getTorontoOffset()}`;
};

const parseMinutesFromTime = (time: string) => {
  const [hour, minute] = time.split(":");
  if (!hour || !minute) return Number.POSITIVE_INFINITY;
  return Number.parseInt(hour, 10) * 60 + Number.parseInt(minute, 10);
};

const aggregateOutburstsForLegacyFields = (entries: OutburstEntry[]) => {
  const filledEntries = entries.filter(
    (entry) => entry.time || entry.duration || entry.trigger,
  );

  if (filledEntries.length === 0) {
    return {
      hadOutburst: false,
      minutes: null as number | null,
      time: null as string | null,
      trigger: null as string | null,
    };
  }

  const durationSum = filledEntries.reduce((sum, entry) => {
    const minutes = Number.parseInt(entry.duration, 10);
    return Number.isFinite(minutes) ? sum + minutes : sum;
  }, 0);

  const earliestWithTime = [...filledEntries]
    .filter((entry) => entry.time)
    .sort((a, b) => parseMinutesFromTime(a.time) - parseMinutesFromTime(b.time))[0];

  const firstTrigger = filledEntries.find((entry) => entry.trigger)?.trigger ?? null;

  return {
    hadOutburst: true,
    minutes: durationSum > 0 ? durationSum : null,
    time: earliestWithTime?.time ? toTorontoTimeWithOffset(earliestWithTime.time) : null,
    trigger: firstTrigger || null,
  };
};

const getTorontoDate = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
  }).format(new Date());

const formatTorontoDateLabel = (date: string) =>
  new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeZone: "America/Toronto",
  }).format(new Date(`${date}T00:00:00`));

const fromStoredTimeToDropdown = (value: string | null) => {
  if (!value) return "";
  return value.slice(0, 5);
};

const sanitizeStoredMood = (value: StoredMoodOption | null): Exclude<MoodOption, ""> | "" =>
  !value || value === "Outburst" ? "" : value;

const emptyMeds = (keys: string[]): MedicationState =>
  Object.fromEntries(keys.map((key) => [key, false]));

const normalizeMeds = (value: MedicationState | null, keys: string[]): MedicationState =>
  Object.fromEntries(
    keys.map((key) => [
      key,
      // Early logs stored Speak+D Omega-3 under the key "omega3".
      Boolean(value?.[key] ?? (key === "speakd_omega3" ? value?.omega3 : undefined)),
    ]),
  );

const hasAnyMedication = (meds: Record<string, boolean> | null) =>
  !!meds && Object.values(meds).some(Boolean);

const getActiveDose = (
  activeDoses: ActiveDoseMap,
  timeOfDay: DoseTimeOfDay,
  medKey: string,
) => activeDoses[`${timeOfDay}:${medKey}`];

const pruneMedsByActiveDose = (
  meds: MedicationState | null,
  timeOfDay: DoseTimeOfDay,
  activeDoses: ActiveDoseMap,
): MedicationState | null => {
  if (!meds) return null;

  const entries = Object.entries(meds).map(([medKey, taken]) => [
    medKey,
    getActiveDose(activeDoses, timeOfDay, medKey)?.dose_value != null ? taken : false,
  ]);

  return Object.fromEntries(entries);
};

const buildDoseSnapshot = (
  meds: MedicationState,
  timeOfDay: DoseTimeOfDay,
  activeDoses: ActiveDoseMap,
): DoseSnapshot => {
  const entries = Object.entries(meds).map(([medKey, taken]) => {
    const activeDose = getActiveDose(activeDoses, timeOfDay, medKey);
    return [
      medKey,
      {
        taken,
        dose_value: activeDose?.dose_value ?? null,
        dose_unit: activeDose?.dose_unit ?? null,
        change_id: activeDose?.id ?? null,
      },
    ];
  });

  return Object.fromEntries(entries);
};

const SavedBadge = () => (
  <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
    Saved for this date
  </span>
);

export default function Home() {
  const { child, canEdit, medications } = useActiveChild();
  const medicationKeys = useMemo(() => medications.map((med) => med.key), [medications]);
  const torontoToday = getTorontoDate();
  const [sleepQuality, setSleepQuality] = useState<number>(0);
  const [morningMood, setMorningMood] = useState<MoodOption>("");
  const [morningHadOutburst, setMorningHadOutburst] = useState<boolean>(false);
  const [morningOutbursts, setMorningOutbursts] = useState<OutburstEntry[]>([]);
  const [eveningMood, setEveningMood] = useState<MoodOption>("");
  const [eveningHadOutburst, setEveningHadOutburst] = useState<boolean>(false);
  const [eveningOutbursts, setEveningOutbursts] = useState<OutburstEntry[]>([]);
  const [morningAppetite, setMorningAppetite] = useState<AppetiteOption>("");
  const [eveningAppetite, setEveningAppetite] = useState<AppetiteOption>("");
  const [morningMeds, setMorningMeds] = useState<MedicationState>(() => emptyMeds(medicationKeys));
  const [eveningMeds, setEveningMeds] = useState<MedicationState>(() => emptyMeds(medicationKeys));
  const [notes, setNotes] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isLoadingToday, setIsLoadingToday] = useState<boolean>(true);
  const [activeDoses, setActiveDoses] = useState<ActiveDoseMap>({});
  const [selectedLogDate, setSelectedLogDate] = useState<string>(torontoToday);
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [todaysLog, setTodaysLog] = useState<DailyLogRecord | null>(null);
  const [morningMedsTouched, setMorningMedsTouched] = useState<boolean>(false);
  const [eveningMedsTouched, setEveningMedsTouched] = useState<boolean>(false);
  const filteredMorningMedicationOptions = useMemo(
    () =>
      medications.filter(
        (med) =>
          med.is_active && getActiveDose(activeDoses, "morning", med.key)?.dose_value != null,
      ),
    [activeDoses, medications],
  );
  const filteredEveningMedicationOptions = useMemo(
    () =>
      medications.filter(
        (med) =>
          med.is_active && getActiveDose(activeDoses, "evening", med.key)?.dose_value != null,
      ),
    [activeDoses, medications],
  );

  const applyRecordToForm = (
    record: DailyLogRecord | null,
    outburstRows: DailyOutburstRow[] = [],
  ) => {
    if (!record) {
      setSleepQuality(0);
      setMorningMood("");
      setMorningHadOutburst(false);
      setMorningOutbursts([]);
      setEveningMood("");
      setEveningHadOutburst(false);
      setEveningOutbursts([]);
      setMorningAppetite("");
      setEveningAppetite("");
      setMorningMeds(emptyMeds(medicationKeys));
      setEveningMeds(emptyMeds(medicationKeys));
      setNotes("");
      setMorningMedsTouched(false);
      setEveningMedsTouched(false);
      return;
    }

    const morningRows = outburstRows
      .filter((row) => row.period === "morning")
      .sort((a, b) => a.occurrence_order - b.occurrence_order)
      .map((row) => ({
        localId: row.id,
        time: fromStoredTimeToDropdown(row.outburst_time),
        duration: row.outburst_minutes != null ? String(row.outburst_minutes) : "",
        trigger: row.outburst_trigger ?? "",
      }));
    const eveningRows = outburstRows
      .filter((row) => row.period === "evening")
      .sort((a, b) => a.occurrence_order - b.occurrence_order)
      .map((row) => ({
        localId: row.id,
        time: fromStoredTimeToDropdown(row.outburst_time),
        duration: row.outburst_minutes != null ? String(row.outburst_minutes) : "",
        trigger: row.outburst_trigger ?? "",
      }));

    const legacyMorningEntry =
      record.morning_outburst_time || record.morning_outburst_minutes || record.morning_outburst_trigger
        ? [
            {
              localId: "legacy-morning",
              time: fromStoredTimeToDropdown(record.morning_outburst_time),
              duration:
                record.morning_outburst_minutes != null
                  ? String(record.morning_outburst_minutes)
                  : "",
              trigger: record.morning_outburst_trigger ?? "",
            } satisfies OutburstEntry,
          ]
        : [];
    const legacyEveningEntry =
      record.evening_outburst_time || record.evening_outburst_minutes || record.evening_outburst_trigger
        ? [
            {
              localId: "legacy-evening",
              time: fromStoredTimeToDropdown(record.evening_outburst_time),
              duration:
                record.evening_outburst_minutes != null
                  ? String(record.evening_outburst_minutes)
                  : "",
              trigger: record.evening_outburst_trigger ?? "",
            } satisfies OutburstEntry,
          ]
        : [];

    const resolvedMorningOutbursts =
      morningRows.length > 0 ? morningRows : legacyMorningEntry;
    const resolvedEveningOutbursts =
      eveningRows.length > 0 ? eveningRows : legacyEveningEntry;

    setSleepQuality(record.sleep_quality ?? 0);
    setMorningMood(sanitizeStoredMood(record.morning_mood));
    setMorningHadOutburst(
      record.morning_had_outburst ||
      record.morning_mood === "Outburst" ||
        resolvedMorningOutbursts.length > 0,
    );
    setMorningOutbursts(resolvedMorningOutbursts);
    setEveningMood(sanitizeStoredMood(record.evening_mood));
    setEveningHadOutburst(
      record.evening_had_outburst ||
      record.evening_mood === "Outburst" ||
        resolvedEveningOutbursts.length > 0,
    );
    setEveningOutbursts(resolvedEveningOutbursts);
    setMorningAppetite(record.morning_appetite ?? "");
    setEveningAppetite(record.evening_appetite ?? "");
    setMorningMeds(normalizeMeds(record.morning_meds, medicationKeys));
    setEveningMeds(normalizeMeds(record.evening_meds, medicationKeys));
    setNotes(record.notes ?? "");
    setMorningMedsTouched(false);
    setEveningMedsTouched(false);
  };

  useEffect(() => {
    const loadSelectedDateLog = async () => {
      setIsLoadingToday(true);
      setTodaysLog(null);
      setActiveDoses({});
      applyRecordToForm(null);

      if (!supabase) {
        setIsLoadingToday(false);
        return;
      }

      const [dailyLogResult, doseChangesResult, outburstsResult] = await Promise.all([
        supabase
          .from("daily_logs")
          .select(DAILY_LOG_COLUMNS)
          .eq("child_id", child.id)
          .eq("log_date", selectedLogDate)
          .maybeSingle(),
        supabase
          .from("medication_dose_changes")
          .select(
            "id, med_key, time_of_day, is_active, dose_value, dose_unit, effective_date, changed_at, notes",
          )
          .eq("child_id", child.id)
          .lte("effective_date", selectedLogDate)
          .order("effective_date", { ascending: false })
          .order("changed_at", { ascending: false }),
        supabase
          .from("daily_log_outbursts")
          .select(OUTBURST_COLUMNS)
          .eq("child_id", child.id)
          .eq("log_date", selectedLogDate)
          .order("period", { ascending: true })
          .order("occurrence_order", { ascending: true }),
      ]);

      if (!dailyLogResult.error && dailyLogResult.data) {
        const record = dailyLogResult.data as DailyLogRecord;
        setTodaysLog(record);
        applyRecordToForm(
          record,
          ((outburstsResult.data as DailyOutburstRow[] | null) ?? []),
        );
      } else if (!dailyLogResult.error && !dailyLogResult.data) {
        applyRecordToForm(null);
      }

      if (!doseChangesResult.error && doseChangesResult.data) {
        const sortedChanges = doseChangesResult.data as DoseChangeRecord[];
        const active: ActiveDoseMap = {};
        const seen = new Set<`${DoseTimeOfDay}:${string}`>();

        sortedChanges.forEach((change) => {
          const key = `${change.time_of_day}:${change.med_key}` as const;
          if (!seen.has(key)) {
            seen.add(key);
            if (!change.is_active) return;
            active[key] = {
              id: change.id,
              dose_value: Number(change.dose_value),
              dose_unit: change.dose_unit,
              effective_date: change.effective_date,
            };
          }
        });

        setActiveDoses(active);
      }

      setIsLoadingToday(false);
    };

    void loadSelectedDateLog();
  }, [selectedLogDate, child.id]);

  const handleMorningMedicationChange = (key: string) => {
    setMorningMedsTouched(true);
    setMorningMeds((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleEveningMedicationChange = (key: string) => {
    setEveningMedsTouched(true);
    setEveningMeds((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleToggleMorningOutburst = (checked: boolean) => {
    setMorningHadOutburst(checked);
    if (checked) {
      setMorningOutbursts((prev) => (prev.length > 0 ? prev : [createOutburstEntry()]));
      return;
    }
    setMorningOutbursts([]);
  };

  const handleToggleEveningOutburst = (checked: boolean) => {
    setEveningHadOutburst(checked);
    if (checked) {
      setEveningOutbursts((prev) => (prev.length > 0 ? prev : [createOutburstEntry()]));
      return;
    }
    setEveningOutbursts([]);
  };

  const updateMorningOutburstEntry = (
    localId: string,
    field: keyof Omit<OutburstEntry, "localId">,
    value: string,
  ) => {
    setMorningOutbursts((prev) =>
      prev.map((entry) =>
        entry.localId === localId ? { ...entry, [field]: value } : entry,
      ),
    );
  };

  const updateEveningOutburstEntry = (
    localId: string,
    field: keyof Omit<OutburstEntry, "localId">,
    value: string,
  ) => {
    setEveningOutbursts((prev) =>
      prev.map((entry) =>
        entry.localId === localId ? { ...entry, [field]: value } : entry,
      ),
    );
  };

  const addMorningOutburstEntry = () =>
    setMorningOutbursts((prev) => [...prev, createOutburstEntry()]);

  const addEveningOutburstEntry = () =>
    setEveningOutbursts((prev) => [...prev, createOutburstEntry()]);

  const removeMorningOutburstEntry = (localId: string) => {
    setMorningOutbursts((prev) => {
      const next = prev.filter((entry) => entry.localId !== localId);
      if (next.length === 0) setMorningHadOutburst(false);
      return next;
    });
  };

  const removeEveningOutburstEntry = (localId: string) => {
    setEveningOutbursts((prev) => {
      const next = prev.filter((entry) => entry.localId !== localId);
      if (next.length === 0) setEveningHadOutburst(false);
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!supabase) {
      alert(
        "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment.",
      );
      return;
    }

    setIsSaving(true);

    const existingMorningMood = sanitizeStoredMood(todaysLog?.morning_mood ?? null);
    const existingEveningMood = sanitizeStoredMood(todaysLog?.evening_mood ?? null);
    const resolvedMorningMood = morningMood || existingMorningMood || null;
    const resolvedEveningMood = eveningMood || existingEveningMood || null;
    const baseMorningMeds = morningMedsTouched
      ? morningMeds
      : (todaysLog?.morning_meds ?? null);
    const baseEveningMeds = eveningMedsTouched
      ? eveningMeds
      : (todaysLog?.evening_meds ?? null);
    const resolvedMorningMeds = pruneMedsByActiveDose(
      baseMorningMeds,
      "morning",
      activeDoses,
    );
    const resolvedEveningMeds = pruneMedsByActiveDose(
      baseEveningMeds,
      "evening",
      activeDoses,
    );
    const resolvedMorningDoses =
      morningMedsTouched && resolvedMorningMeds
        ? buildDoseSnapshot(resolvedMorningMeds, "morning", activeDoses)
        : (todaysLog?.morning_doses ?? null);
    const resolvedEveningDoses =
      eveningMedsTouched && resolvedEveningMeds
        ? buildDoseSnapshot(resolvedEveningMeds, "evening", activeDoses)
        : (todaysLog?.evening_doses ?? null);
    const morningEntriesForSave = morningHadOutburst ? morningOutbursts : [];
    const eveningEntriesForSave = eveningHadOutburst ? eveningOutbursts : [];
    const morningOutburstAggregate =
      aggregateOutburstsForLegacyFields(morningEntriesForSave);
    const eveningOutburstAggregate =
      aggregateOutburstsForLegacyFields(eveningEntriesForSave);

    const payload: DailyLogRecord = {
      log_date: selectedLogDate,
      sleep_quality: sleepQuality > 0 ? sleepQuality : (todaysLog?.sleep_quality ?? null),
      morning_mood: resolvedMorningMood,
      morning_had_outburst: morningOutburstAggregate.hadOutburst,
      morning_outburst_minutes: morningOutburstAggregate.minutes,
      morning_outburst_time: morningOutburstAggregate.time,
      morning_outburst_trigger: morningOutburstAggregate.trigger,
      morning_appetite: morningAppetite || todaysLog?.morning_appetite || null,
      morning_meds: resolvedMorningMeds,
      morning_doses: resolvedMorningDoses,
      evening_mood: resolvedEveningMood,
      evening_had_outburst: eveningOutburstAggregate.hadOutburst,
      evening_outburst_minutes: eveningOutburstAggregate.minutes,
      evening_outburst_time: eveningOutburstAggregate.time,
      evening_outburst_trigger: eveningOutburstAggregate.trigger,
      evening_appetite: eveningAppetite || todaysLog?.evening_appetite || null,
      evening_meds: resolvedEveningMeds,
      evening_doses: resolvedEveningDoses,
      notes: notes.trim() || todaysLog?.notes || null,
    };

    try {
      const outburstRowsPayload = [
        ...morningEntriesForSave.map((entry, index) => ({
          period: "morning" as const,
          occurrence_order: index,
          outburst_time: entry.time ? toTorontoTimeWithOffset(entry.time) : null,
          outburst_minutes: entry.duration ? Number.parseInt(entry.duration, 10) : null,
          outburst_trigger: entry.trigger || null,
        })),
        ...eveningEntriesForSave.map((entry, index) => ({
          period: "evening" as const,
          occurrence_order: index,
          outburst_time: entry.time ? toTorontoTimeWithOffset(entry.time) : null,
          outburst_minutes: entry.duration ? Number.parseInt(entry.duration, 10) : null,
          outburst_trigger: entry.trigger || null,
        })),
      ].filter(
        (entry) =>
          entry.outburst_time != null ||
          entry.outburst_minutes != null ||
          entry.outburst_trigger != null,
      );

      // One database call saves the log and replaces its outbursts together.
      const { error, data } = await supabase.rpc("save_daily_log", {
        p_child_id: child.id,
        p_log_date: selectedLogDate,
        p_log: payload,
        p_outbursts: outburstRowsPayload,
      });

      if (error) {
        alert(`Failed to save log: ${error.message}`);
        return;
      }

      const savedRecord = data as DailyLogRecord;
      setTodaysLog(savedRecord);
      const { data: refreshedOutbursts } = await supabase
        .from("daily_log_outbursts")
        .select(OUTBURST_COLUMNS)
        .eq("child_id", child.id)
        .eq("log_date", selectedLogDate)
        .order("period", { ascending: true })
        .order("occurrence_order", { ascending: true });
      applyRecordToForm(savedRecord, (refreshedOutbursts as DailyOutburstRow[] | null) ?? []);
      alert("Log Saved!");
    } catch {
      alert("Failed to save log due to a network error.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-100 p-4 sm:p-6">
      <div className="mx-auto w-full max-w-xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200 sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              {child.nickname}&apos;s Daily Log
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Record key updates from today in one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/training"
              className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Training Plans
            </Link>
            <Link
              href="/checklists"
              className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Checklists
            </Link>
            <Link
              href="/doses"
              className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Manage Doses
            </Link>
            <Link
              href="/history"
              className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              View History Charts
            </Link>
          </div>
        </div>

        {isLoadingToday && (
          <p className="mt-4 text-sm text-gray-500">Loading today&apos;s saved log...</p>
        )}

        {!isLoadingToday && todaysLog && (
          <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            Entry exists for {formatTorontoDateLabel(selectedLogDate)}. Leaving
            fields blank will keep the previously saved value.
          </p>
        )}

        <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDatePicker((prev) => !prev)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
            >
              {showDatePicker ? "Hide Date Picker" : "Fill Previous Date"}
            </button>
            {selectedLogDate !== torontoToday && (
              <button
                type="button"
                onClick={() => setSelectedLogDate(torontoToday)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
              >
                Back to Today
              </button>
            )}
            <span className="text-sm text-gray-600">
              Editing: {formatTorontoDateLabel(selectedLogDate)}
            </span>
          </div>
          {showDatePicker && (
            <div className="mt-3">
              <label
                htmlFor="logDate"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Select date to edit
              </label>
              <input
                id="logDate"
                type="date"
                value={selectedLogDate}
                max={torontoToday}
                onChange={(event) => setSelectedLogDate(event.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
              />
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          <section>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Sleep Quality
              {todaysLog?.sleep_quality != null && <SavedBadge />}
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => setSleepQuality(rating)}
                  className="text-2xl leading-none transition hover:scale-105"
                  aria-label={`Rate sleep ${rating} out of 5`}
                >
                  <span
                    className={
                      rating <= sleepQuality ? "text-amber-400" : "text-gray-300"
                    }
                  >
                    ★
                  </span>
                </button>
              ))}
              <span className="ml-2 text-sm text-gray-600">
                {sleepQuality > 0 ? `${sleepQuality}/5` : "Not rated"}
              </span>
            </div>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900">Morning</h2>

            <div className="mt-3 space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
              <div>
                <label
                  htmlFor="morningMood"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Morning Mood
                  {todaysLog?.morning_mood && <SavedBadge />}
                </label>
                <select
                  id="morningMood"
                  value={morningMood}
                  onChange={(event) => setMorningMood(event.target.value as MoodOption)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                >
                  <option value="">Select mood</option>
                  <option value="Calm">Calm</option>
                  <option value="Happy">Happy</option>
                  <option value="Irritable">Irritable</option>
                  <option value="Energetic">Energetic</option>
                </select>
              </div>

              <div className="rounded-lg border border-gray-200 bg-white px-3 py-2">
                <label className="flex items-center gap-3 text-sm font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={morningHadOutburst}
                    onChange={(event) =>
                      handleToggleMorningOutburst(event.target.checked)
                    }
                    className="h-4 w-4 rounded border-gray-300 text-slate-900 focus:ring-slate-600"
                  />
                  {child.nickname} had an outburst?
                  {todaysLog?.morning_had_outburst && <SavedBadge />}
                </label>
              </div>

              {morningHadOutburst && (
                <div className="space-y-3">
                  {morningOutbursts.map((entry, index) => (
                    <div
                      key={entry.localId}
                      className="rounded-lg border border-gray-200 bg-white p-3"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-700">
                          Morning Outburst #{index + 1}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeMorningOutburstEntry(entry.localId)}
                          className="rounded-md border border-red-300 px-2 py-1 text-xs font-medium text-red-700 transition hover:bg-red-50"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-2 block text-sm font-medium text-gray-700">
                            Outburst Time (Toronto)
                            {todaysLog?.morning_outburst_time && index === 0 && <SavedBadge />}
                          </label>
                          <select
                            value={entry.time}
                            onChange={(event) =>
                              updateMorningOutburstEntry(
                                entry.localId,
                                "time",
                                event.target.value,
                              )
                            }
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                          >
                            <option value="">Select time</option>
                            {outburstTimeOptions.map((time) => (
                              <option key={time} value={time}>
                                {time}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-2 block text-sm font-medium text-gray-700">
                            Potential Trigger
                            {todaysLog?.morning_outburst_trigger && index === 0 && <SavedBadge />}
                          </label>
                          <TriggerSelect
                            value={entry.trigger}
                            onChange={(label) =>
                              updateMorningOutburstEntry(entry.localId, "trigger", label)
                            }
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-sm font-medium text-gray-700">
                            Outburst Duration (minutes)
                            {todaysLog?.morning_outburst_minutes != null && index === 0 && (
                              <SavedBadge />
                            )}
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={entry.duration}
                            onChange={(event) =>
                              updateMorningOutburstEntry(
                                entry.localId,
                                "duration",
                                event.target.value,
                              )
                            }
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  <div>
                    <button
                      type="button"
                      onClick={addMorningOutburstEntry}
                      className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                    >
                      Add Morning Outburst
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="morningAppetite"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Morning Appetite
                  {todaysLog?.morning_appetite && <SavedBadge />}
                </label>
                <select
                  id="morningAppetite"
                  value={morningAppetite}
                  onChange={(event) =>
                    setMorningAppetite(event.target.value as AppetiteOption)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                >
                  <option value="">Select appetite</option>
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                </select>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-gray-700">
                  Morning Medications
                  {hasAnyMedication(todaysLog?.morning_meds ?? null) && <SavedBadge />}
                </legend>
                {filteredMorningMedicationOptions.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No active morning medications with a dose.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {filteredMorningMedicationOptions.map((med) => (
                      <label
                        key={med.key}
                        className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(morningMeds[med.key])}
                          onChange={() => handleMorningMedicationChange(med.key)}
                          className="h-4 w-4 rounded border-gray-300 text-slate-900 focus:ring-slate-600"
                        />
                        <span className="text-sm text-gray-700">
                          {med.label}
                          {getActiveDose(activeDoses, "morning", med.key) && (
                            <span className="text-gray-500">
                              {" "}
                              - {getActiveDose(activeDoses, "morning", med.key)?.dose_value}{" "}
                              {getActiveDose(activeDoses, "morning", med.key)?.dose_unit}
                            </span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            </div>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900">Evening</h2>

            <div className="mt-3 space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
              <div>
                <label
                  htmlFor="eveningMood"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Evening Mood
                  {todaysLog?.evening_mood && <SavedBadge />}
                </label>
                <select
                  id="eveningMood"
                  value={eveningMood}
                  onChange={(event) => setEveningMood(event.target.value as MoodOption)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                >
                  <option value="">Select mood</option>
                  <option value="Calm">Calm</option>
                  <option value="Happy">Happy</option>
                  <option value="Irritable">Irritable</option>
                  <option value="Energetic">Energetic</option>
                </select>
              </div>

              <div className="rounded-lg border border-gray-200 bg-white px-3 py-2">
                <label className="flex items-center gap-3 text-sm font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={eveningHadOutburst}
                    onChange={(event) =>
                      handleToggleEveningOutburst(event.target.checked)
                    }
                    className="h-4 w-4 rounded border-gray-300 text-slate-900 focus:ring-slate-600"
                  />
                  {child.nickname} had an outburst?
                  {todaysLog?.evening_had_outburst && <SavedBadge />}
                </label>
              </div>

              {eveningHadOutburst && (
                <div className="space-y-3">
                  {eveningOutbursts.map((entry, index) => (
                    <div
                      key={entry.localId}
                      className="rounded-lg border border-gray-200 bg-white p-3"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-700">
                          Evening Outburst #{index + 1}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeEveningOutburstEntry(entry.localId)}
                          className="rounded-md border border-red-300 px-2 py-1 text-xs font-medium text-red-700 transition hover:bg-red-50"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-2 block text-sm font-medium text-gray-700">
                            Outburst Time (Toronto)
                            {todaysLog?.evening_outburst_time && index === 0 && <SavedBadge />}
                          </label>
                          <select
                            value={entry.time}
                            onChange={(event) =>
                              updateEveningOutburstEntry(
                                entry.localId,
                                "time",
                                event.target.value,
                              )
                            }
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                          >
                            <option value="">Select time</option>
                            {outburstTimeOptions.map((time) => (
                              <option key={time} value={time}>
                                {time}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-2 block text-sm font-medium text-gray-700">
                            Potential Trigger
                            {todaysLog?.evening_outburst_trigger && index === 0 && <SavedBadge />}
                          </label>
                          <TriggerSelect
                            value={entry.trigger}
                            onChange={(label) =>
                              updateEveningOutburstEntry(entry.localId, "trigger", label)
                            }
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-sm font-medium text-gray-700">
                            Outburst Duration (minutes)
                            {todaysLog?.evening_outburst_minutes != null && index === 0 && (
                              <SavedBadge />
                            )}
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={entry.duration}
                            onChange={(event) =>
                              updateEveningOutburstEntry(
                                entry.localId,
                                "duration",
                                event.target.value,
                              )
                            }
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  <div>
                    <button
                      type="button"
                      onClick={addEveningOutburstEntry}
                      className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                    >
                      Add Evening Outburst
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="eveningAppetite"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Evening Appetite
                  {todaysLog?.evening_appetite && <SavedBadge />}
                </label>
                <select
                  id="eveningAppetite"
                  value={eveningAppetite}
                  onChange={(event) =>
                    setEveningAppetite(event.target.value as AppetiteOption)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
                >
                  <option value="">Select appetite</option>
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                </select>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-gray-700">
                  Evening Medications
                  {hasAnyMedication(todaysLog?.evening_meds ?? null) && <SavedBadge />}
                </legend>
                {filteredEveningMedicationOptions.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No active evening medications with a dose.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {filteredEveningMedicationOptions.map((med) => (
                      <label
                        key={med.key}
                        className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(eveningMeds[med.key])}
                          onChange={() => handleEveningMedicationChange(med.key)}
                          className="h-4 w-4 rounded border-gray-300 text-slate-900 focus:ring-slate-600"
                        />
                        <span className="text-sm text-gray-700">
                          {med.label}
                          {getActiveDose(activeDoses, "evening", med.key) && (
                            <span className="text-gray-500">
                              {" "}
                              - {getActiveDose(activeDoses, "evening", med.key)?.dose_value}{" "}
                              {getActiveDose(activeDoses, "evening", med.key)?.dose_unit}
                            </span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            </div>
          </section>

          <section>
            <label
              htmlFor="notes"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Notes
              {todaysLog?.notes && <SavedBadge />}
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={4}
              placeholder="Add general observations..."
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
          </section>

          {!canEdit && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              You have view-only access to {child.nickname}&apos;s log.
            </p>
          )}
          <button
            type="submit"
            disabled={isSaving || isLoadingToday || !canEdit}
            className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSaving ? "Saving..." : "Save Daily Log"}
          </button>
        </form>
      </div>
    </main>
  );
}
