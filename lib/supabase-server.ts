import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

const getConfig = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  return { url, anonKey };
};

export async function createSupabaseServerClient() {
  const { url, anonKey } = getConfig();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a context that cannot set cookies; proxy.ts refreshes them instead.
        }
      },
    },
  });
}

export type RequestUser = { user: User; supabase: SupabaseClient };

/**
 * Resolves the signed-in user for an API request. Accepts either the web
 * session cookie or `Authorization: Bearer <access token>` (native apps).
 * The returned client acts as that user, so RLS applies to its queries.
 */
export async function getRequestUser(request: Request): Promise<RequestUser | null> {
  const authorization = request.headers.get("authorization");

  if (authorization?.toLowerCase().startsWith("bearer ")) {
    const { url, anonKey } = getConfig();
    const accessToken = authorization.slice(7).trim();
    const client = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getUser(accessToken);
    return error || !data.user ? null : { user: data.user, supabase: client };
  }

  const client = await createSupabaseServerClient();
  const { data } = await client.auth.getUser();
  return data.user ? { user: data.user, supabase: client } : null;
}
