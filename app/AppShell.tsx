"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { childAvatarOptions } from "@/lib/shared/children";
import { ChildProvider, useChildContext } from "./ChildProvider";

const UNGATED_PREFIXES = ["/login", "/auth"];
const NO_CHILD_REQUIRED_PREFIXES = ["/settings", "/invite"];

const NAV_ITEMS = [
  { href: "/", label: "Log", fullLabel: "Daily Log" },
  { href: "/history", label: "History", fullLabel: "History" },
  { href: "/training", label: "Training", fullLabel: "Training" },
  { href: "/checklists", label: "Lists", fullLabel: "Checklists" },
  { href: "/doses", label: "Doses", fullLabel: "Doses" },
  { href: "/settings", label: "Settings", fullLabel: "Settings" },
] as const;

const matchesPrefix = (path: string, prefixes: string[]) =>
  prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

const isActivePath = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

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

function ChildSwitcher() {
  const { childList, activeChild, selectChild } = useChildContext();

  return (
    <div className="flex min-w-0 items-center gap-2">
      {activeChild && <ChildAvatar nickname={activeChild.nickname} avatar={activeChild.avatar} size="sm" />}
      {childList.length > 1 ? (
        <select
          aria-label="Select child"
          value={activeChild?.id ?? ""}
          onChange={(event) => selectChild(event.target.value)}
          className="max-w-[10rem] truncate rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-medium text-gray-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300 sm:max-w-xs"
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
  );
}

function TopBar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <ChildSwitcher />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
              >
                {item.fullLabel}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => void signOut()}
            className="ml-1 rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
          >
            Sign out
          </button>
        </nav>

        <button
          type="button"
          onClick={() => void signOut()}
          className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-gray-100 md:hidden"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}

function BottomTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid max-w-5xl grid-cols-6 gap-0.5 px-1 pt-1">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center rounded-lg px-1 py-2 text-[11px] font-medium leading-tight transition ${
                  active ? "bg-slate-900 text-white" : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ShellChrome({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-100">
      <TopBar />
      <div className="pb-20 md:pb-0">{children}</div>
      <BottomTabs />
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
    <main className="p-4 sm:p-6">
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
      <ShellChrome>
        {children}
      </ShellChrome>
    );
  }

  if (!activeChild) {
    return (
      <ShellChrome>
        {error ? <FullScreenMessage>Unable to load your children: {error}</FullScreenMessage> : <FirstChildOnboarding />}
      </ShellChrome>
    );
  }

  return (
    <ShellChrome>
      {configLoaded ? (
        <div key={activeChild.id}>{children}</div>
      ) : (
        <FullScreenMessage>Loading {activeChild.nickname}&apos;s settings...</FullScreenMessage>
      )}
    </ShellChrome>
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
