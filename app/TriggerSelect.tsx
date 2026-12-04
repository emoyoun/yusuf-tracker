"use client";

import { useState, type KeyboardEvent } from "react";
import { supabase } from "@/lib/supabase";
import { useActiveChild } from "./ChildProvider";

const ADD_OPTION = "__add_trigger__";

const selectClassName =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300";

export default function TriggerSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (label: string) => void;
}) {
  const { child, canEdit, triggers, refreshConfig } = useActiveChild();
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeLabels = triggers.filter((trigger) => trigger.is_active).map((trigger) => trigger.label);
  // Keep showing a value that was saved before its trigger was archived or renamed.
  const options = value && !activeLabels.includes(value) ? [...activeLabels, value] : activeLabels;

  const cancel = () => {
    setAdding(false);
    setNewLabel("");
    setError(null);
  };

  const save = async () => {
    const label = newLabel.trim();
    if (!supabase || !label) return;

    setSaving(true);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc("add_child_trigger", {
      p_child_id: child.id,
      p_label: label,
    });
    setSaving(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    await refreshConfig();
    onChange((data as { label: string }).label);
    cancel();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void save();
    }
    if (event.key === "Escape") cancel();
  };

  if (adding) {
    return (
      <div className="space-y-2">
        <div className="flex gap-2">
          <input
            type="text"
            autoFocus
            maxLength={40}
            value={newLabel}
            onChange={(event) => setNewLabel(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="e.g. Loud noise"
            aria-label="New trigger name"
            className={selectClassName}
          />
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || !newLabel.trim()}
            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {saving ? "Adding..." : "Add"}
          </button>
          <button
            type="button"
            onClick={cancel}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  if (options.length === 0 && !adding) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-gray-600">
          No triggers yet. Add one here, or open Settings for common examples.
        </p>
        {canEdit && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            + Add trigger...
          </button>
        )}
      </div>
    );
  }

  return (
    <select
      value={value}
      onChange={(event) => {
        if (event.target.value === ADD_OPTION) {
          setAdding(true);
          return;
        }
        onChange(event.target.value);
      }}
      className={selectClassName}
    >
      <option value="">Select trigger</option>
      {options.map((label) => (
        <option key={label} value={label}>
          {label}
        </option>
      ))}
      {canEdit && <option value={ADD_OPTION}>+ Add trigger...</option>}
    </select>
  );
}
