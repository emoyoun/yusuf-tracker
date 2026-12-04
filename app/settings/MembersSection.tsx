"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  roleDescriptions,
  roleLabels,
  type ChildRole,
  type ChildSummary,
} from "@/lib/shared/children";
import { useChildContext } from "../ChildProvider";
import {
  Section,
  dangerButtonClass,
  iconButtonClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./ui";

type Member = { user_id: string; role: ChildRole; display_name: string | null };
type PendingInvite = { id: string; role: ChildRole; expires_at: string };

const ROLES: ChildRole[] = ["owner", "caregiver", "viewer"];

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric" }).format(new Date(value));

export default function MembersSection({ child }: { child: ChildSummary }) {
  const { user, refreshChildren } = useChildContext();
  const isOwner = child.role === "owner";
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [inviteRole, setInviteRole] = useState<ChildRole>("caregiver");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;

    const { data: memberRows, error: membersError } = await supabase
      .from("child_members")
      .select("user_id, role")
      .eq("child_id", child.id)
      .order("created_at", { ascending: true });
    if (membersError) {
      setError(membersError.message);
      return;
    }

    const userIds = (memberRows ?? []).map((row) => row.user_id);
    const { data: profiles } = userIds.length
      ? await supabase.from("profiles").select("id, display_name").in("id", userIds)
      : { data: [] };
    const nameById = new Map((profiles ?? []).map((profile) => [profile.id, profile.display_name]));

    setMembers(
      (memberRows ?? []).map((row) => ({
        user_id: row.user_id,
        role: row.role as ChildRole,
        display_name: nameById.get(row.user_id) ?? null,
      })),
    );

    if (isOwner) {
      const { data: inviteRows } = await supabase
        .from("child_invites")
        .select("id, role, expires_at")
        .eq("child_id", child.id)
        .is("accepted_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });
      setInvites((inviteRows as PendingInvite[]) ?? []);
    }
    setError(null);
  }, [child.id, isOwner]);

  useEffect(() => {
    const timeoutId = setTimeout(() => void load(), 0);
    return () => clearTimeout(timeoutId);
  }, [load]);

  const createInvite = async () => {
    if (!supabase) return;
    setBusy(true);
    setCopied(false);
    const { data, error: rpcError } = await supabase.rpc("create_child_invite", {
      p_child_id: child.id,
      p_role: inviteRole,
    });
    setBusy(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setInviteLink(`${window.location.origin}/invite/${data as string}`);
    await load();
  };

  const copyLink = async () => {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
  };

  const revokeInvite = async (inviteId: string) => {
    if (!supabase) return;
    const { error: deleteError } = await supabase.from("child_invites").delete().eq("id", inviteId);
    if (deleteError) setError(deleteError.message);
    setInviteLink(null);
    await load();
  };

  const changeRole = async (member: Member, role: ChildRole) => {
    if (!supabase || role === member.role) return;
    const { error: updateError } = await supabase
      .from("child_members")
      .update({ role })
      .eq("child_id", child.id)
      .eq("user_id", member.user_id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    if (member.user_id === user?.id) await refreshChildren(child.id);
    await load();
  };

  const removeMember = async (member: Member) => {
    if (!supabase) return;
    const isSelf = member.user_id === user?.id;
    const confirmed = window.confirm(
      isSelf
        ? `Leave ${child.nickname}? You will lose access until someone invites you again.`
        : `Remove ${member.display_name ?? "this person"} from ${child.nickname}?`,
    );
    if (!confirmed) return;

    const { error: deleteError } = await supabase
      .from("child_members")
      .delete()
      .eq("child_id", child.id)
      .eq("user_id", member.user_id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    if (isSelf) {
      await refreshChildren();
      return;
    }
    await load();
  };

  return (
    <Section
      id="members"
      title="Caregivers"
      description={`People who can see ${child.nickname}'s logs.`}
    >
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      <ul className="divide-y divide-gray-100">
        {members.map((member) => {
          const isSelf = member.user_id === user?.id;
          return (
            <li key={member.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-sm text-gray-900">
                {member.display_name ?? "Unnamed caregiver"}
                {isSelf && <span className="ml-1 text-xs text-gray-500">(you)</span>}
              </span>
              <div className="flex items-center gap-2">
                {isOwner ? (
                  <select
                    aria-label="Role"
                    value={member.role}
                    onChange={(event) => void changeRole(member, event.target.value as ChildRole)}
                    className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900"
                  >
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {roleLabels[role]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs text-gray-600">{roleLabels[member.role]}</span>
                )}
                {(isOwner || isSelf) && (
                  <button type="button" onClick={() => void removeMember(member)} className={iconButtonClass}>
                    {isSelf ? "Leave" : "Remove"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {isOwner && (
        <div className="mt-4 space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm font-medium text-gray-900">Invite someone</p>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Invite role"
              value={inviteRole}
              onChange={(event) => setInviteRole(event.target.value as ChildRole)}
              className={`${inputClass} w-auto`}
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {roleLabels[role]}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => void createInvite()} disabled={busy} className={primaryButtonClass}>
              {busy ? "Creating..." : "Create invite link"}
            </button>
          </div>
          <p className="text-xs text-gray-500">{roleDescriptions[inviteRole]}.</p>

          {inviteLink && (
            <div className="space-y-2 rounded-lg bg-white p-3 ring-1 ring-gray-200">
              <p className="text-xs text-gray-600">
                Send this link privately. It works once and expires in 7 days. It won&apos;t be shown again.
              </p>
              <div className="flex gap-2">
                <input readOnly value={inviteLink} className={inputClass} onFocus={(event) => event.target.select()} />
                <button type="button" onClick={() => void copyLink()} className={secondaryButtonClass}>
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          )}

          {invites.length > 0 && (
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">Pending invites</p>
              <ul className="space-y-1">
                {invites.map((invite) => (
                  <li key={invite.id} className="flex items-center justify-between gap-2 text-sm text-gray-700">
                    <span>
                      {roleLabels[invite.role]} invite, expires {formatDate(invite.expires_at)}
                    </span>
                    <button type="button" onClick={() => void revokeInvite(invite.id)} className={dangerButtonClass}>
                      Revoke
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
