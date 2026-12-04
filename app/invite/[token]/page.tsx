"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useChildContext } from "../../ChildProvider";

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { refreshChildren } = useChildContext();
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = async () => {
    if (!supabase || !token) return;
    setAccepting(true);
    setError(null);

    const { data, error: rpcError } = await supabase.rpc("accept_child_invite", { p_token: token });
    if (rpcError) {
      setError(rpcError.message);
      setAccepting(false);
      return;
    }

    await refreshChildren(data as string);
    router.replace("/");
  };

  return (
    <main className="flex min-h-[70vh] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-gray-200 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">You&apos;re invited</h1>
        <p className="mt-2 text-sm text-gray-600">
          Someone invited you to help track a child. Accepting lets you see their logs. Your email
          stays private; they will only see your display name.
        </p>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => void accept()}
            disabled={accepting}
            className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {accepting ? "Joining..." : "Accept invite"}
          </button>
          <Link href="/" className="text-sm text-gray-600 underline">
            Not now
          </Link>
        </div>
      </div>
    </main>
  );
}
