import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getRequestUser } from "@/lib/supabase-server";

export async function POST(request: Request) {
  const auth = await getRequestUser(request);
  if (!auth) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const admin = getSupabaseAdmin();
  const userId = auth.user.id;

  try {
    const { data: ownedRows, error: ownedError } = await admin
      .from("child_members")
      .select("child_id")
      .eq("user_id", userId)
      .eq("role", "owner");
    if (ownedError) throw new Error(ownedError.message);

    const ownedChildIds = (ownedRows ?? []).map((row) => row.child_id as string);
    let soleOwnedChildIds: string[] = [];

    if (ownedChildIds.length > 0) {
      const { data: otherOwners, error: otherOwnersError } = await admin
        .from("child_members")
        .select("child_id")
        .in("child_id", ownedChildIds)
        .eq("role", "owner")
        .neq("user_id", userId);
      if (otherOwnersError) throw new Error(otherOwnersError.message);

      const sharedOwnership = new Set((otherOwners ?? []).map((row) => row.child_id as string));
      soleOwnedChildIds = ownedChildIds.filter((id) => !sharedOwnership.has(id));
    }

    // Deleting a child cascades to its logs, memberships, invites and insights.
    if (soleOwnedChildIds.length > 0) {
      const { error: deleteChildrenError } = await admin
        .from("children")
        .delete()
        .in("id", soleOwnedChildIds);
      if (deleteChildrenError) throw new Error(deleteChildrenError.message);
    }

    // Removes the profile and remaining memberships through their foreign-key cascades.
    const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId);
    if (deleteUserError) throw new Error(deleteUserError.message);

    return NextResponse.json({ deletedChildren: soleOwnedChildIds.length });
  } catch (error) {
    console.error("[api/account/delete]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not delete the account." },
      { status: 500 },
    );
  }
}
