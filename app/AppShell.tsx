"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { childAvatarOptions } from "@/lib/shared/children";
import { ChildProvider, useChildContext } from "./ChildProvider";

const UNGATED_PREFIXES = ["/login", "/auth"];
const NO_CHILD_REQUIRED_PREFIXES = ["/settings", "/invite"];

const matchesPrefix = (path: string, prefixes: string[]) =>
  prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

export function ChildAvatar({
  nickname,
  avatar,
  size = "md",
}: {
  nickname: string;
  avatar: string | null;
  size?: "sm" | "md";
}) {
  const dimensions = size === "sm" ? "h-7 w-7 text-sm" : "h-9 w-9 text-lg";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex ${dimensions} shrink-0 items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-700 ring-1 ring-slate-200`}
    >
      {avatar || nickname.charAt(0).toUpperCase()}
    </span>
  );
}

export async function signOut() {
  await supabase?.auth.signOut();
  window.location.assign("/login");
}

function FullScreenMessage({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
      <p className="text-sm text-gray-600">{children}</p>
    </main>
  );
}

function TopBar() {
  const { childList, activeChild, selectChild } = useChildContext();

  return (
    <div className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          {activeChild && <ChildAvatar nickname={activeChild.nickname} avatar={activeChild.avatar} size="sm" />}
          {childList.length > 1 ? (
            <select
              aria-label="Select child"
              value={activeChild?.id ?? ""}
              onChange={(event) => selectChild(event.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-medium text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
            >
              {childList.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.nickname}
                </option>
              ))}
            </select>
          ) : (
            <span className="truncate text-sm font-semibold text-gray-900">
              {activeChild?.nickname ?? "No child selected"}
            </span>
          )}
        </div>
        <nav className="flex flex-wrap items-center gap-1">
          {[
            { href: "/", label: "Daily Log" },
            { href: "/history", label: "History" },
            { href: "/training", label: "Training" },
            { href: "/checklists", label: "Checklists" },
            { href: "/doses", label: "Doses" },
            { href: "/settings", label: "Settings" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-2 py-1.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
            >
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-lg px-2 py-1.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
          >
            Sign out
          </button>
        </nav>
      </div>
    </div>
  );
}

export function AddChildForm({
  onCreated,
  submitLabel = "Add child",
}: {
  onCreated: (childId: string) => void | Promise<void>;
  submitLabel?: string;
}) {
  const [nickname, setNickname] = useState("");
  const [avatar, setAvatar] = useState<string>(childAvatarOptions[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !nickname.trim()) return;

    setSaving(true);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc("create_child", {
      p_nickname: nickname.trim(),
      p_avatar: avatar,
    });

    if (rpcError) {
      setError(rpcError.message);
      setSaving(false);
      return;
    }

    setNickname("");
    setSaving(false);
    await onCreated(data as string);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="childNickname" className="mb-1 block text-sm font-medium text-gray-700">
          Nickname
        </label>
        <input
          id="childNickname"
          type="text"
          required
          maxLength={30}
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          placeholder="e.g. Little bear"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300"
        />
        <p className="mt-1 text-xs text-gray-500">
          Use a nickname or initial rather than a full name. Only people you invite will see it.
        </p>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-gray-700">Avatar</legend>
        <div className="flex flex-wrap gap-2">
          {childAvatarOptions.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setAvatar(option)}
              aria-pressed={avatar === option}
              className={`flex h-10 w-10 items-center justify-center rounded-full text-xl ring-1 transition ${
                avatar === option ? "bg-slate-900 ring-slate-900" : "bg-white ring-gray-300 hover:bg-gray-50"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </fieldset>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={saving || !nickname.trim()}
        className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {saving ? "Adding..." : submitLabel}
      </button>
    </form>
  );
}

function FirstChildOnboarding() {
  const { refreshChildren } = useChildContext();

  return (
    <main className="min-h-screen bg-gray-100 p-4 sm:p-6">
      <div className="mx-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Add your first child</h1>
        <p className="mt-1 text-sm text-gray-600">
          Each child gets their own daily log, medications, triggers, and history. New profiles start
          empty — you&apos;ll add medications and triggers in Settings. If someone already tracks your
          child here, ask them for an invite link instead.
        </p>
        <div className="mt-6">
          <AddChildForm onCreated={(childId) => refreshChildren(childId)} submitLabel="Start tracking" />
        </div>
      </div>
    </main>
  );
}

function Gate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { status, activeChild, configLoaded, error } = useChildContext();

  useEffect(() => {
    if (status === "signed-out") {
      window.location.assign(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, pathname]);

  if (status === "loading") return <FullScreenMessage>Loading...</FullScreenMessage>;
  if (status === "signed-out") {
    return <FullScreenMessage>{error ?? "Redirecting to sign in..."}</FullScreenMessage>;
  }

  if (matchesPrefix(pathname, NO_CHILD_REQUIRED_PREFIXES)) {
    return (
      <>
        <TopBar />
        {children}
      </>
    );
  }

  if (!activeChild) {
    return (
      <>
        <TopBar />
        {error ? <FullScreenMessage>Unable to load your children: {error}</FullScreenMessage> : <FirstChildOnboarding />}
      </>
    );
  }

  return (
    <>
      <TopBar />
      {configLoaded ? (
        <div key={activeChild.id}>{children}</div>
      ) : (
        <FullScreenMessage>Loading {activeChild.nickname}&apos;s settings...</FullScreenMessage>
      )}
    </>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (matchesPrefix(pathname, UNGATED_PREFIXES)) return <>{children}</>;

  return (
    <ChildProvider>
      <Gate>{children}</Gate>
    </ChildProvider>
  );
}
