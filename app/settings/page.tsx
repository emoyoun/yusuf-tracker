"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { childAvatarOptions, roleLabels, type ChildSummary } from "@/lib/shared/children";
import { AddChildForm, ChildAvatar, signOut } from "../AppShell";
import { useChildContext } from "../ChildProvider";
import MedicationsSection from "./MedicationsSection";
import MembersSection from "./MembersSection";
import TriggersSection from "./TriggersSection";
import {
  Section,
  dangerButtonClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./ui";

function AccountSection() {
  const { user } = useChildContext();
  const [displayName, setDisplayName] = useState("");
  const [savedName, setSavedName] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!supabase || !user) return;
    void supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setDisplayName(data?.display_name ?? "");
        setSavedName(data?.display_name ?? "");
      });
  }, [user]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !user) return;

    setSaving(true);
    setMessage(null);
    const trimmed = displayName.trim();
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: trimmed || null })
      .eq("id", user.id);
    setSaving(false);

    if (error) {
      setMessage(`Could not save: ${error.message}`);
      return;
    }
    setSavedName(trimmed);
    setDisplayName(trimmed);
    setMessage("Saved.");
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      "Delete your account? Children you are the only owner of will be deleted with all their logs. This cannot be undone.",
    );
    if (!confirmed) return;

    setDeleting(true);
    const response = await fetch("/api/account/delete", { method: "POST" });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      alert(body?.error ?? "Could not delete your account. Please try again.");
      setDeleting(false);
      return;
    }
    await signOut();
  };

  return (
    <Section
      id="account"
      title="Your account"
      description="Your email is only used to sign in. It is never shown to other caregivers."
    >
      <div className="space-y-4">
        <p className="text-sm text-gray-700">
          Signed in as <span className="font-medium text-gray-900">{user?.email ?? "unknown"}</span>
        </p>

        <form onSubmit={handleSave} className="space-y-2">
          <label htmlFor="displayName" className="block text-sm font-medium text-gray-700">
            Display name
          </label>
          <div className="flex gap-2">
            <input
              id="displayName"
              type="text"
              maxLength={40}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder='e.g. "Mom" or "Grandpa"'
              className={inputClass}
            />
            <button
              type="submit"
              disabled={saving || displayName.trim() === savedName}
              className={primaryButtonClass}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
          <p className="text-xs text-gray-500">
            Shown to people who share a child with you. A role like &quot;Mom&quot; works well.
          </p>
          {message && <p className="text-sm text-gray-600">{message}</p>}
        </form>

        <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-4">
          <button type="button" onClick={() => void signOut()} className={secondaryButtonClass}>
            Sign out
          </button>
          <button
            type="button"
            onClick={() => void handleDeleteAccount()}
            disabled={deleting}
            className={dangerButtonClass}
          >
            {deleting ? "Deleting..." : "Delete account"}
          </button>
        </div>
      </div>
    </Section>
  );
}

function ChildrenSection() {
  const { childList, activeChild, selectChild, refreshChildren } = useChildContext();
  const [showAddForm, setShowAddForm] = useState(false);

  return (
    <Section id="children" title="Children" description="Switch between children or add another one.">
      <ul className="divide-y divide-gray-100">
        {childList.map((child) => (
          <li key={child.id} className="flex items-center justify-between gap-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <ChildAvatar nickname={child.nickname} avatar={child.avatar} size="sm" />
              <span className="truncate text-sm font-medium text-gray-900">{child.nickname}</span>
              <span className="text-xs text-gray-500">{roleLabels[child.role]}</span>
            </div>
            {child.id === activeChild?.id ? (
              <span className="text-xs font-medium text-emerald-700">Selected</span>
            ) : (
              <button
                type="button"
                onClick={() => selectChild(child.id)}
                className={secondaryButtonClass}
              >
                Switch
              </button>
            )}
          </li>
        ))}
        {childList.length === 0 && (
          <li className="py-2 text-sm text-gray-600">No children yet.</li>
        )}
      </ul>

      <div className="mt-4">
        {showAddForm ? (
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
            <AddChildForm
              onCreated={async (childId) => {
                await refreshChildren(childId);
                setShowAddForm(false);
              }}
            />
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="mt-2 w-full text-sm text-gray-600 underline"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setShowAddForm(true)} className={secondaryButtonClass}>
            + Add a child
          </button>
        )}
      </div>
    </Section>
  );
}

function ChildProfileSection({ child }: { child: ChildSummary }) {
  const { refreshChildren } = useChildContext();
  const isOwner = child.role === "owner";
  const [nickname, setNickname] = useState(child.nickname);
  const [avatar, setAvatar] = useState(child.avatar ?? childAvatarOptions[0]);
  const [aiEnabled, setAiEnabled] = useState(child.ai_insights_enabled);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const isDirty =
    nickname.trim() !== child.nickname ||
    avatar !== (child.avatar ?? childAvatarOptions[0]) ||
    aiEnabled !== child.ai_insights_enabled;

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !nickname.trim()) return;

    setSaving(true);
    setMessage(null);
    const { error } = await supabase
      .from("children")
      .update({ nickname: nickname.trim(), avatar, ai_insights_enabled: aiEnabled })
      .eq("id", child.id);
    setSaving(false);

    if (error) {
      setMessage(`Could not save: ${error.message}`);
      return;
    }
    await refreshChildren(child.id);
    setMessage("Saved.");
  };

  return (
    <Section
      id="child-profile"
      title={`${child.nickname}'s profile`}
      description={isOwner ? undefined : "Only owners can change the profile."}
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label htmlFor="profileNickname" className="mb-1 block text-sm font-medium text-gray-700">
            Nickname
          </label>
          <input
            id="profileNickname"
            type="text"
            required
            maxLength={30}
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            disabled={!isOwner}
            className={inputClass}
          />
        </div>

        <fieldset disabled={!isOwner}>
          <legend className="mb-1 text-sm font-medium text-gray-700">Avatar</legend>
          <div className="flex flex-wrap gap-2">
            {childAvatarOptions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setAvatar(option)}
                aria-pressed={avatar === option}
                className={`flex h-10 w-10 items-center justify-center rounded-full text-xl ring-1 transition disabled:opacity-60 ${
                  avatar === option ? "bg-slate-900 ring-slate-900" : "bg-white ring-gray-300 hover:bg-gray-50"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex items-start gap-3 rounded-lg border border-gray-200 p-3">
          <input
            type="checkbox"
            checked={aiEnabled}
            onChange={(event) => setAiEnabled(event.target.checked)}
            disabled={!isOwner}
            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-slate-900 focus:ring-slate-400"
          />
          <span className="text-sm text-gray-700">
            <span className="block font-medium text-gray-900">AI pattern insights</span>
            Sends the last 30 days of logs (no names or emails) to Google Gemini once a day, and
            whenever someone taps &quot;Run Analysis Now&quot;.
          </span>
        </label>

        {isOwner && (
          <div className="flex items-center gap-3">
            <button type="submit" disabled={saving || !isDirty || !nickname.trim()} className={primaryButtonClass}>
              {saving ? "Saving..." : "Save profile"}
            </button>
            {message && <p className="text-sm text-gray-600">{message}</p>}
          </div>
        )}
      </form>
    </Section>
  );
}

const EXPORT_TABLES = [
  "daily_logs",
  "daily_log_outbursts",
  "medication_dose_changes",
  "child_medications",
  "child_triggers",
  "checklists",
  "training_plans",
  "ai_insights",
] as const;

function DataSection({ child }: { child: ChildSummary }) {
  const { refreshChildren } = useChildContext();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleExport = async () => {
    if (!supabase) return;
    const client = supabase;
    setExporting(true);

    try {
      const results = await Promise.all(
        EXPORT_TABLES.map((table) => client.from(table).select("*").eq("child_id", child.id)),
      );
      const failed = results.find((result) => result.error);
      if (failed?.error) throw new Error(failed.error.message);

      const tables = Object.fromEntries(
        EXPORT_TABLES.map((table, index) => [table, results[index].data ?? []]),
      ) as Record<(typeof EXPORT_TABLES)[number], { id: string }[]>;

      const checklistIds = tables.checklists.map((row) => row.id);
      const planIds = tables.training_plans.map((row) => row.id);
      const [checklistItems, planItems] = await Promise.all([
        checklistIds.length
          ? client.from("checklist_items").select("*").in("checklist_id", checklistIds)
          : Promise.resolve({ data: [], error: null }),
        planIds.length
          ? client.from("training_plan_items").select("*").in("plan_id", planIds)
          : Promise.resolve({ data: [], error: null }),
      ]);
      const itemIds = ((planItems.data ?? []) as { id: string }[]).map((row) => row.id);
      const progress = itemIds.length
        ? await client.from("training_plan_progress").select("*").in("training_item_id", itemIds)
        : { data: [], error: null };

      const exportData = {
        exported_at: new Date().toISOString(),
        child: { nickname: child.nickname, avatar: child.avatar },
        ...tables,
        checklist_items: checklistItems.data ?? [],
        training_plan_items: planItems.data ?? [],
        training_plan_progress: progress.data ?? [],
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${child.nickname.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "child"}-export.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      alert(`Export failed: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!supabase) return;
    const typed = window.prompt(
      `This permanently deletes ${child.nickname} and every log, dose change, checklist, training plan and insight for them, for everyone they are shared with.\n\nType the nickname to confirm:`,
    );
    if (typed?.trim() !== child.nickname) return;

    setDeleting(true);
    const { error } = await supabase.from("children").delete().eq("id", child.id);
    setDeleting(false);

    if (error) {
      alert(`Could not delete: ${error.message}`);
      return;
    }
    await refreshChildren();
  };

  return (
    <Section id="data" title="Your data" description={`Download or delete everything recorded for ${child.nickname}.`}>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void handleExport()} disabled={exporting} className={secondaryButtonClass}>
          {exporting ? "Preparing..." : "Export data (JSON)"}
        </button>
        {child.role === "owner" && (
          <button type="button" onClick={() => void handleDelete()} disabled={deleting} className={dangerButtonClass}>
            {deleting ? "Deleting..." : `Delete ${child.nickname}`}
          </button>
        )}
      </div>
    </Section>
  );
}

export default function SettingsPage() {
  const { activeChild, configLoaded } = useChildContext();

  return (
    <main className="min-h-screen bg-gray-100 p-4 sm:p-6">
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Settings</h1>
        <AccountSection />
        <ChildrenSection />
        {activeChild && configLoaded && (
          <div key={activeChild.id} className="space-y-4">
            <ChildProfileSection child={activeChild} />
            <MembersSection child={activeChild} />
            <MedicationsSection child={activeChild} />
            <TriggersSection child={activeChild} />
            <DataSection child={activeChild} />
          </div>
        )}
      </div>
    </main>
  );
}
