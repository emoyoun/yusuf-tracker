# First sign-up and ownership claim

The database is ready for multi-user access. Row Level Security is on. Yusuf's
existing logs are attached to a child profile, waiting for you to claim them.

## 1. Environment variables

`.env.local` and Vercel need:

```bash
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
GOOGLE_GENERATIVE_AI_API_KEY=...
CRON_SECRET=...
# optional:
GEMINI_MODEL=gemini-2.5-flash
```

## 2. Supabase Auth

1. **Authentication → Providers → Email**: enabled.
2. Prefer **OTP / magic link** (no password). Confirm signup can stay off if
   "Confirm email" is disabled when using OTP-only sign-in — with
   `signInWithOtp` + `shouldCreateUser: true`, the code itself proves the email.
3. Add `mohamad.yonos@gmail.com` to your Supabase organization/team so the
   built-in email can deliver your first code before Resend is set up.
4. Site URL and redirect allow list should include your local and production
   origins, for example:
   - `http://localhost:3000`
   - `http://localhost:3000/auth/confirm`
   - `https://your-app.vercel.app`
   - `https://your-app.vercel.app/auth/confirm`

## 3. Claim Yusuf

1. Deploy or run `npm run dev`.
2. Open the app → you should be redirected to `/login`.
3. Sign in with **`mohamad.yonos@gmail.com`** and enter the email code.
4. You should land on the Daily Log with Yusuf selected automatically.
5. Confirm in Supabase SQL:

```sql
select u.email, m.role, c.nickname
from auth.users u
join public.child_members m on m.user_id = u.id
join public.children c on c.id = m.child_id
where lower(u.email) = 'mohamad.yonos@gmail.com';

select count(*) from public.pending_child_claims; -- should be 0
```

## 4. Drop the claim mechanism (phase C)

After the query above shows you as Yusuf's owner and `pending_child_claims` is
empty, apply:

`supabase/migrations/20261204000200_accounts_phase_c_drop_claims.sql`

That removes the one-time email claim so no email addresses stay in app tables.

## 5. Resend

Follow [RESEND_SETUP.md](./RESEND_SETUP.md) when you have a sending domain.
