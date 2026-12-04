"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/lib/supabase";
import {
  canEditRole,
  type ChildMedication,
  type ChildRole,
  type ChildSummary,
  type ChildTrigger,
} from "@/lib/shared/children";

type SessionUser = { id: string; email: string | null };

type ChildContextValue = {
  status: "loading" | "signed-out" | "ready";
  user: SessionUser | null;
  childList: ChildSummary[];
  activeChild: ChildSummary | null;
  medications: ChildMedication[];
  triggers: ChildTrigger[];
  configLoaded: boolean;
  error: string | null;
  selectChild: (childId: string) => void;
  refreshChildren: (selectId?: string) => Promise<void>;
  refreshConfig: () => Promise<void>;
};

const ChildContext = createContext<ChildContextValue | null>(null);

const selectedChildStorageKey = (userId: string) => `selected-child:${userId}`;

type MembershipRow = {
  role: ChildRole;
  children: {
    id: string;
    nickname: string;
    avatar: string | null;
    ai_insights_enabled: boolean;
  } | null;
};

export function ChildProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ChildContextValue["status"]>("loading");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [childList, setChildList] = useState<ChildSummary[]>([]);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);
  const [medications, setMedications] = useState<ChildMedication[]>([]);
  const [triggers, setTriggers] = useState<ChildTrigger[]>([]);
  const [configChildId, setConfigChildId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChildren = useCallback(async (userId: string, selectId?: string) => {
    if (!supabase) return;

    const { data, error: queryError } = await supabase
      .from("child_members")
      .select("role, children(id, nickname, avatar, ai_insights_enabled)")
      .eq("user_id", userId);

    if (queryError) {
      setError(queryError.message);
      return;
    }

    const list = ((data as unknown as MembershipRow[]) ?? [])
      .filter((row) => row.children)
      .map((row) => ({ ...row.children!, role: row.role }))
      .sort((a, b) => a.nickname.localeCompare(b.nickname));

    const stored = window.localStorage.getItem(selectedChildStorageKey(userId));
    const preferred = [selectId, stored].find((id) => id && list.some((child) => child.id === id));
    const nextId = preferred ?? list[0]?.id ?? null;

    setChildList(list);
    setActiveChildId(nextId);
    if (nextId) window.localStorage.setItem(selectedChildStorageKey(userId), nextId);
    setError(null);
  }, []);

  useEffect(() => {
    if (!supabase) {
      const timeoutId = setTimeout(() => {
        setError("Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
        setStatus("signed-out");
      }, 0);
      return () => clearTimeout(timeoutId);
    }

    const client = supabase;
    let cancelled = false;

    const applySession = async (sessionUser: { id: string; email?: string | null } | null) => {
      if (cancelled) return;
      if (!sessionUser) {
        setUser(null);
        setChildList([]);
        setActiveChildId(null);
        setStatus("signed-out");
        return;
      }
      setUser({ id: sessionUser.id, email: sessionUser.email ?? null });
      await loadChildren(sessionUser.id);
      if (!cancelled) setStatus("ready");
    };

    void client.auth.getUser().then(({ data }) => applySession(data.user));

    const { data: subscription } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") void applySession(null);
      if (event === "SIGNED_IN" && session?.user) void applySession(session.user);
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [loadChildren]);

  const loadConfig = useCallback(async (childId: string) => {
    if (!supabase) return;

    const [medsResult, triggersResult] = await Promise.all([
      supabase
        .from("child_medications")
        .select("id, key, label, default_unit, sort_order, is_active")
        .eq("child_id", childId)
        .order("sort_order", { ascending: true })
        .order("label", { ascending: true }),
      supabase
        .from("child_triggers")
        .select("id, label, color, sort_order, is_active")
        .eq("child_id", childId)
        .order("sort_order", { ascending: true })
        .order("label", { ascending: true }),
    ]);

    if (medsResult.error || triggersResult.error) {
      setError(medsResult.error?.message ?? triggersResult.error?.message ?? "Unable to load settings.");
      return;
    }

    setMedications((medsResult.data as ChildMedication[]) ?? []);
    setTriggers((triggersResult.data as ChildTrigger[]) ?? []);
    setConfigChildId(childId);
  }, []);

  useEffect(() => {
    if (!activeChildId) return;
    const timeoutId = setTimeout(() => void loadConfig(activeChildId), 0);
    return () => clearTimeout(timeoutId);
  }, [activeChildId, loadConfig]);

  const value = useMemo<ChildContextValue>(
    () => ({
      status,
      user,
      childList,
      activeChild: childList.find((child) => child.id === activeChildId) ?? null,
      medications,
      triggers,
      configLoaded: activeChildId != null && configChildId === activeChildId,
      error,
      selectChild: (childId: string) => {
        setActiveChildId(childId);
        if (user) window.localStorage.setItem(selectedChildStorageKey(user.id), childId);
      },
      refreshChildren: async (selectId?: string) => {
        if (user) await loadChildren(user.id, selectId);
      },
      refreshConfig: async () => {
        if (activeChildId) await loadConfig(activeChildId);
      },
    }),
    [status, user, childList, activeChildId, medications, triggers, configChildId, error, loadChildren, loadConfig],
  );

  return <ChildContext.Provider value={value}>{children}</ChildContext.Provider>;
}

export function useChildContext() {
  const context = useContext(ChildContext);
  if (!context) throw new Error("useChildContext must be used inside ChildProvider");
  return context;
}

/** For pages rendered behind the child gate in AppShell, where a child is always selected. */
export function useActiveChild() {
  const context = useChildContext();
  const child = context.activeChild;
  if (!child) throw new Error("useActiveChild requires a selected child");

  return {
    child,
    role: child.role,
    canEdit: canEditRole(child.role),
    isOwner: child.role === "owner",
    medications: context.medications,
    triggers: context.triggers,
    refreshConfig: context.refreshConfig,
    refreshChildren: context.refreshChildren,
  };
}
