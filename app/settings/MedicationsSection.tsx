"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import {
  canEditRole,
  EXAMPLE_MEDICATIONS,
  medicationKeyFromLabel,
  type ChildMedication,
  type ChildSummary,
} from "@/lib/shared/children";
import { useChildContext } from "../ChildProvider";
import { Section, iconButtonClass, inputClass, moveItem, primaryButtonClass } from "./ui";

const UNIT_SUGGESTIONS = ["mg", "mcg", "ml", "g", "IU", "drops", "tablets", "capsules", "gummies", "puffs"];

const uniqueKey = (label: string, existing: ChildMedication[]) => {
  const base = medicationKeyFromLabel(label) || "medication";
  const taken = new Set(existing.map((med) => med.key));
  if (!taken.has(base)) return base;
  for (let suffix = 2; ; suffix += 1) {
    const candidate = `${base.slice(0, 36)}_${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
};

function MedicationRow({
  med,
  canEdit,
  isFirst,
  isLast,
  onUpdate,
  onMove,
}: {
  med: ChildMedication;
  canEdit: boolean;
  isFirst: boolean;
  isLast: boolean;
  onUpdate: (id: string, changes: Partial<ChildMedication>) => Promise<void>;
  onMove: (id: string, direction: -1 | 1) => Promise<void>;
}) {
  const [label, setLabel] = useState(med.label);
  const [unit, setUnit] = useState(med.default_unit);

  return (
    <li className={`flex flex-wrap items-center gap-2 py-2 ${med.is_active ? "" : "opacity-60"}`}>
      <input
        aria-label="Medication name"
        value={label}
        maxLength={40}
        disabled={!canEdit || !med.is_active}
        onChange={(event) => setLabel(event.target.value)}
        onBlur={() => {
          const trimmed = label.trim();
          if (!trimmed) return setLabel(med.label);
          if (trimmed !== med.label) void onUpdate(med.id, { label: trimmed });
        }}
        className={`${inputClass} min-w-0 flex-1`}
      />
      <input
        aria-label="Unit"
        list="medication-units"
        value={unit}
        maxLength={16}
        disabled={!canEdit || !med.is_active}
        onChange={(event) => setUnit(event.target.value)}
        onBlur={() => {
          const trimmed = unit.trim();
          if (!trimmed) return setUnit(med.default_unit);
          if (trimmed !== med.default_unit) void onUpdate(med.id, { default_unit: trimmed });
        }}
        className={`${inputClass} w-24`}
      />
      {canEdit && (
        <div className="flex gap-1">
          {med.is_active && (
            <>
              <button type="button" aria-label="Move up" disabled={isFirst} onClick={() => void onMove(med.id, -1)} className={iconButtonClass}>
                ↑
              </button>
              <button type="button" aria-label="Move down" disabled={isLast} onClick={() => void onMove(med.id, 1)} className={iconButtonClass}>
                ↓
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void onUpdate(med.id, { is_active: !med.is_active })}
            className={iconButtonClass}
          >
            {med.is_active ? "Archive" : "Restore"}
          </button>
        </div>
      )}
    </li>
  );
}

export default function MedicationsSection({ child }: { child: ChildSummary }) {
  const { medications, refreshConfig } = useChildContext();
  const canEdit = canEditRole(child.role);
  const [newLabel, setNewLabel] = useState("");
  const [newUnit, setNewUnit] = useState("mg");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = medications.filter((med) => med.is_active);
  const archived = medications.filter((med) => !med.is_active);

  const updateMedication = async (id: string, changes: Partial<ChildMedication>) => {
    if (!supabase) return;
    const { error: updateError } = await supabase.from("child_medications").update(changes).eq("id", id);
    setError(updateError?.message ?? null);
    await refreshConfig();
  };

  const moveMedication = async (id: string, direction: -1 | 1) => {
    if (!supabase) return;
    const client = supabase;
    const reordered = moveItem(active, id, direction);
    if (!reordered) return;
    const results = await Promise.all(
      reordered.map((med) =>
        client.from("child_medications").update({ sort_order: med.sort_order }).eq("id", med.id),
      ),
    );
    setError(results.find((result) => result.error)?.error?.message ?? null);
    await refreshConfig();
  };

  const addMedication = async (label: string, unit: string) => {
    if (!supabase) return false;
    const trimmedLabel = label.trim();
    const trimmedUnit = unit.trim() || "mg";
    if (!trimmedLabel) return false;

    setSaving(true);
    const { error: insertError } = await supabase.from("child_medications").insert({
      child_id: child.id,
      key: uniqueKey(trimmedLabel, medications),
      label: trimmedLabel,
      default_unit: trimmedUnit,
      sort_order: active.length,
    });
    setSaving(false);

    if (insertError) {
      setError(insertError.message);
      return false;
    }
    setError(null);
    await refreshConfig();
    return true;
  };

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!(await addMedication(newLabel, newUnit))) return;
    setNewLabel("");
  };

  const existingLabels = new Set(medications.map((med) => med.label.toLowerCase()));
  const unusedExamples = EXAMPLE_MEDICATIONS.filter(
    (example) => !existingLabels.has(example.label.toLowerCase()),
  );

  return (
    <Section
      id="medications"
      title="Medications and supplements"
      description="These show up as checkboxes in the daily log and in dose changes. New profiles start empty — add only what your child actually takes. Archiving hides one without touching past logs."
    >
      <datalist id="medication-units">
        {UNIT_SUGGESTIONS.map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      {active.length === 0 ? (
        <p className="text-sm text-gray-600">
          No medications yet. Add your own below, or tap an example to start.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {active.map((med, index) => (
            <MedicationRow
              key={`${med.id}-${med.label}-${med.default_unit}`}
              med={med}
              canEdit={canEdit}
              isFirst={index === 0}
              isLast={index === active.length - 1}
              onUpdate={updateMedication}
              onMove={moveMedication}
            />
          ))}
        </ul>
      )}

      {canEdit && unusedExamples.length > 0 && (
        <div className="mt-4 rounded-xl border border-dashed border-gray-300 bg-gray-50 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Examples (not added yet)
          </p>
          <p className="mt-1 text-xs text-gray-600">
            Generic starting ideas only. Tap one to add it — nothing is saved until you choose.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {unusedExamples.map((example) => (
              <button
                key={example.label}
                type="button"
                disabled={saving}
                onClick={() => void addMedication(example.label, example.unit)}
                className="rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                + {example.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {canEdit && (
        <form onSubmit={handleAdd} className="mt-4 flex flex-wrap gap-2">
          <input
            aria-label="New medication name"
            placeholder="Add a medication or supplement"
            value={newLabel}
            maxLength={40}
            onChange={(event) => setNewLabel(event.target.value)}
            className={`${inputClass} min-w-0 flex-1`}
          />
          <input
            aria-label="New medication unit"
            list="medication-units"
            value={newUnit}
            maxLength={16}
            onChange={(event) => setNewUnit(event.target.value)}
            className={`${inputClass} w-24`}
          />
          <button type="submit" disabled={saving || !newLabel.trim()} className={primaryButtonClass}>
            {saving ? "Adding..." : "Add"}
          </button>
        </form>
      )}

      {archived.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-gray-600">Archived ({archived.length})</summary>
          <ul className="mt-2 divide-y divide-gray-100">
            {archived.map((med) => (
              <MedicationRow
                key={med.id}
                med={med}
                canEdit={canEdit}
                isFirst
                isLast
                onUpdate={updateMedication}
                onMove={moveMedication}
              />
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}
