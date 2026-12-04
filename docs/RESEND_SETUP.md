# Sign-in email with Resend

Supabase Auth sends the 6-digit sign-in codes. Resend delivers them. The app
code does not call Resend directly.

## 1. Domain and Resend

1. Pick a domain you own (for example `yourapp.com`).
2. Create a [Resend](https://resend.com) account and add that domain.
3. Add the DNS records Resend shows (SPF + DKIM) at your registrar, then wait
   until Resend marks the domain as verified.
4. Create an API key with **Sending access** only. Copy it once.

## 2. Supabase custom SMTP

In the Supabase dashboard: **Authentication → Emails → SMTP Settings**.

| Field | Value |
| --- | --- |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | your Resend API key |
| Sender email | `no-reply@yourdomain.com` |
| Sender name | your app name |

Keep the API key only in Supabase. Do not put it in `.env.local` or the repo.

## 3. Rate limits

Under **Authentication → Rate Limits**, raise the email send limit to something
like 30 per hour so it stays under Resend's free plan (100 emails/day).

## 4. Email templates must show the code

Supabase's default Magic Link / Confirm signup templates only include a link.
Edit both templates so the body includes the 6-digit code:

```html
<p>Your sign-in code is:</p>
<p style="font-size: 28px; letter-spacing: 6px; font-weight: bold;">{{ .Token }}</p>
<p>Or <a href="{{ .ConfirmationURL }}">click here</a> to sign in.</p>
```

Without `{{ .Token }}`, the login screen has no code to accept.

Also set OTP length to **6** and expiry to about **10 minutes** under Auth
settings if those options are available.

## 5. Until Resend is connected

Supabase's built-in email often only delivers to members of your Supabase
team. Add `mohamad.yonos@gmail.com` as a team member so your first sign-up
code arrives.

## Free plan reminder

Resend Free: 3,000 emails/month, max 100/day. Move to Pro ($20/month) if
sign-ins regularly hit the daily cap.
