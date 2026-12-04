"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import {
  canEditRole,
  colorForTrigger,
  EXAMPLE_TRIGGERS,
  type ChildSummary,
  type ChildTrigger,
} from "@/lib/shared/children";
import { useChildContext } from "../ChildProvider";
import { Section, iconButtonClass, inputClass, moveItem, primaryButtonClass } from "./ui";

function TriggerRow({
  trigger,
  canEdit,
  updateHistory,
  isFirst,
  isLast,
  onRename,
  onUpdate,
  onMove,
}: {
  trigger: ChildTrigger;
  canEdit: boolean;
  updateHistory: boolean;
  isFirst: boolean;
  isLast: boolean;
  onRename: (id: string, label: string, updateHistory: boolean) => Promise<boolean>;
  onUpdate: (id: string, changes: Partial<ChildTrigger>) => Promise<void>;
  onMove: (id: string, direction: -1 | 1) => Promise<void>;
}) {
  const savedColor = colorForTrigger(trigger.label, trigger.color);
  const [label, setLabel] = useState(trigger.label);
  const [color, setColor] = useState(savedColor);
  const disabled = !canEdit || !trigger.is_active;

  return (
    <li className={`flex flex-wrap items-center gap-2 py-2 ${trigger.is_active ? "" : "opacity-60"}`}>
      <input
        type="color"
        aria-label={`Color for ${trigger.label}`}
        value={color}
        disabled={disabled}
        onChange={(event) => setColor(event.target.value)}
        onBlur={() => {
          if (color !== savedColor) void onUpdate(trigger.id, { color });
        }}
        className="h-9 w-9 shrink-0 cursor-pointer rounded border border-gray-300 bg-white p-0.5 disabled:cursor-not-allowed"
      />
      <input
        aria-label="Trigger name"
        value={label}
        maxLength={40}
        disabled={disabled}
        onChange={(event) => setLabel(event.target.value)}
        onBlur={async () => {
          const trimmed = label.trim().replace(/\s+/g, " ");
          if (!trimmed || trimmed === trigger.label) return setLabel(trigger.label);
          const ok = await onRename(trigger.id, trimmed, updateHistory);
          if (!ok) setLabel(trigger.label);
        }}
        className={`${inputClass} min-w-0 flex-1`}
      />
      {canEdit && (
        <div className="flex gap-1">
          {trigger.is_active && (
            <>
              <button type="button" aria-label="Move up" disabled={isFirst} onClick={() => void onMove(trigger.id, -1)} className={iconButtonClass}>
                ↑
              </button>
              <button type="button" aria-label="Move down" disabled={isLast} onClick={() => void onMove(trigger.id, 1)} className={iconButtonClass}>
                ↓
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void onUpdate(trigger.id, { is_active: !trigger.is_active })}
            className={iconButtonClass}
          >
            {trigger.is_active ? "Archive" : "Restore"}
          </button>
        </div>
      )}
    </li>
  );
}

export default function TriggersSection({ child }: { child: ChildSummary }) {
  const { triggers, refreshConfig } = useChildContext();
  const canEdit = canEditRole(child.role);
  const [newLabel, setNewLabel] = useState("");
  const [updateHistory, setUpdateHistory] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = triggers.filter((trigger) => trigger.is_active);
  const archived = triggers.filter((trigger) => !trigger.is_active);

  const renameTrigger = async (id: string, label: string, alsoHistory: boolean) => {
    if (!supabase) return false;
    const { error: rpcError } = await supabase.rpc("rename_child_trigger", {
      p_trigger_id: id,
      p_label: label,
      p_update_history: alsoHistory,
    });
    setError(rpcError?.message ?? null);
    await refreshConfig();
    return !rpcError;
  };

  const updateTrigger = async (id: string, changes: Partial<ChildTrigger>) => {
    if (!supabase) return;
    const { error: updateError } = await supabase.from("child_triggers").update(changes).eq("id", id);
    setError(updateError?.message ?? null);
    await refreshConfig();
  };

  const moveTrigger = async (id: string, direction: -1 | 1) => {
    if (!supabase) return;
    const client = supabase;
    const reordered = moveItem(active, id, direction);
    if (!reordered) return;
    const results = await Promise.all(
      reordered.map((trigger) =>
        client.from("child_triggers").update({ sort_order: trigger.sort_order }).eq("id", trigger.id),
      ),
    );
    setError(results.find((result) => result.error)?.error?.message ?? null);
    await refreshConfig();
  };

  const addTrigger = async (label: string) => {
    if (!supabase || !label.trim()) return false;

    setSaving(true);
    const { error: rpcError } = await supabase.rpc("add_child_trigger", {
      p_child_id: child.id,
      p_label: label,
    });
    setSaving(false);

    if (rpcError) {
      setError(rpcError.message);
      return false;
    }
    setError(null);
    await refreshConfig();
    return true;
  };

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!(await addTrigger(newLabel))) return;
    setNewLabel("");
  };

  const existingLabels = new Set(triggers.map((trigger) => trigger.label.toLowerCase()));
  const unusedExamples = EXAMPLE_TRIGGERS.filter(
    (label) => !existingLabels.has(label.toLowerCase()),
  );

  return (
    <Section
      id="triggers"
      title="Outburst triggers"
      description="The choices offered when logging an outburst. Caregivers can also add one right from the daily log. New profiles start empty — add only what fits your child."
    >
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      {canEdit && (
        <label className="mb-2 flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={updateHistory}
            onChange={(event) => setUpdateHistory(event.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-slate-900 focus:ring-slate-400"
          />
          When renaming, also update past logs that used the old name
        </label>
      )}

      {active.length === 0 ? (
        <p className="text-sm text-gray-600">
          No triggers yet. Add your own below, or tap an example to start.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {active.map((trigger, index) => (
            <TriggerRow
              key={`${trigger.id}-${trigger.label}-${trigger.color ?? ""}`}
              trigger={trigger}
              canEdit={canEdit}
              updateHistory={updateHistory}
              isFirst={index === 0}
              isLast={index === active.length - 1}
              onRename={renameTrigger}
              onUpdate={updateTrigger}
              onMove={moveTrigger}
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
            Common patterns for autistic children. Tap one to add it — only what you choose is saved.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {unusedExamples.map((label) => (
              <button
                key={label}
                type="button"
                disabled={saving}
                onClick={() => void addTrigger(label)}
                className="rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                + {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {canEdit && (
        <form onSubmit={handleAdd} className="mt-4 flex gap-2">
          <input
            aria-label="New trigger name"
            placeholder="Add a trigger"
            value={newLabel}
            maxLength={40}
            onChange={(event) => setNewLabel(event.target.value)}
            className={`${inputClass} min-w-0 flex-1`}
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
            {archived.map((trigger) => (
              <TriggerRow
                key={trigger.id}
                trigger={trigger}
                canEdit={canEdit}
                updateHistory={updateHistory}
                isFirst
                isLast
                onRename={renameTrigger}
                onUpdate={updateTrigger}
                onMove={moveTrigger}
              />
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}
