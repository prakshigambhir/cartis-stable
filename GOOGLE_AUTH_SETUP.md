# Carrot authentication setup

Flow: email + new password + confirmation → confirm email → profile, OR Google authentication → profile. Returning users sign in and reuse their saved profile. An existing verified veterinarian lands in Research center. OAuth does not grant reviewer qualifications or admin privileges. Google users do not need to create a separate Carrot password.

## Current validation limits

Email/password uses the existing Supabase Auth service. The new Google client flow is wired, with provider preflight, PKCE via the existing Supabase client, fixed same-site return URL, and error handling. End-to-end authentication is not confirmed: on December 1, 2026, the configured project host odyzwnxidtxjughigycn.supabase.co failed DNS resolution in both the browser and terminal. The Supabase dashboard required sign-in, so project state and Google provider activation could not be inspected. Do not assume credentials are present or the project is active. Restore/check the existing project before changing configuration. No live configuration has been altered.

## Setup required in the owner's accounts

1. Sign in to https://supabase.com/dashboard/project/odyzwnxidtxjughigycn. Confirm this is the intended project and that it is active. If paused, restore it using the dashboard. If the project was removed, recover it or explicitly choose a replacement; do not silently create a new database or discard user records.
2. In Google Auth Platform, select/create the Carrot Google Cloud project. Configure Branding and Audience as appropriate. Request only normal sign-in scopes (openid, email, profile). If in testing mode, add the intended Google test users.
3. Create an OAuth client with type Web application. Set production JavaScript origin to https://feedmecarrot.vercel.app. If local testing is needed, add http://127.0.0.1:4180 as a development origin.
4. Set the authorized Google redirect URI to exactly https://odyzwnxidtxjughigycn.supabase.co/auth/v1/callback (confirm against the active Supabase project's Google provider panel). This is the Supabase callback, not Carrot's page URL.
5. In Supabase Authentication → Sign In / Providers → Google, enter the Google client ID and client secret directly, enable Google and save. Keep the secret in Supabase only; never put it in app JavaScript, Git, an issue, a screenshot or chat.
6. In Supabase Authentication → URL Configuration, confirm Site URL https://feedmecarrot.vercel.app/ and add the permitted production return URL. For development, also permit http://127.0.0.1:4180/ and http://127.0.0.1:4180/?auth=real. Avoid broad production wildcards.
7. Keep email verification enabled. Existing SMTP configuration is separate from Google OAuth; do not replace or disclose its password.
8. Deploy the reviewed frontend. Test a fresh email signup + confirmation + profile; returning email login; Google new user + profile; returning Google user; cancellation; password reset; sign-out; account isolation. Check same-email provider behavior in Supabase before inviting users; do not implement a client-side account merge.

## Local preview

http://127.0.0.1:4180/?auth=real#signup loads the real auth client and entirely skips fictional role/client overrides. Requests go to the configured Supabase project, not the local QA database. The local role selector remains at /#login for isolated workflow testing. No test password is stored locally or used to imitate real authentication. The auth=real marker is retained on local OAuth/email callback URLs to avoid returning a real user into the fictional fixture.

Official configuration references:
- https://supabase.com/docs/guides/auth/social-sign-in/auth-google
- https://supabase.com/docs/guides/auth/redirect-urls
