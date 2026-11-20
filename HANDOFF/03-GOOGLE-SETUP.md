# Google sign-in setup (owner does this once, ~10 minutes, free)

1. Go to https://console.cloud.google.com and sign in with the school Gmail. Create a project named `Sanskruti Attendance`.
2. Menu → **APIs & Services → OAuth consent screen** (or "Google Auth Platform"). User type **External**. App name `Sanskruti Attendance`, support email = your Gmail. Add your own email as developer contact. Save.
3. **Data access / Scopes**: add `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` (non-sensitive, no verification needed).
4. **Audience / Publishing status**: click **Publish app** (move from Testing to In production). If you stay in Testing, only emails you add as Test users can sign in.
5. **Credentials → Create credentials → OAuth client ID** → type **Web application** → name `Sanskruti web`.
6. **Authorized redirect URIs** → add exactly: `https://YOUR-WORKER-URL/api/auth/google/callback` (your real `workers.dev` address, no trailing slash). Create.
7. Copy the **Client ID** and **Client secret**.
8. Cloudflare → your Worker → Settings → Variables and Secrets → add as **Secrets**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Deploy.
9. Open the site: the "Continue with Google" button now appears. Only emails already added as users (or approved access requests) can enter.
