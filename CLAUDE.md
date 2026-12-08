# Carrot: project handoff

Latest source: December 8, 2026. Repository: https://github.com/prakshigambhir/cartis-stable. Live site: https://feedmecarrot.vercel.app. This release synchronizes the current source with GitHub main; verify DEPLOYMENT_STATUS.md before deploying.

Brand wordmark is feedmecarrot with an inline vector horseshoe replacing the o in carrot. Keep the shared carrotWordmark() helper, static sidebar SVG and brand.css consistent; preserve accessible full-name labels.

## Architecture
Plain HTML/CSS and classic JavaScript; hash routes; no React/bundler/build. Keep index.html script order: modules wrap render() and clearWorkspaceMemory(). Root files are the shipping source.

- home.js/home.css: public events section uses the shared selected catalogue, independent anonymous location/30-day/90-day/current-year filters and safe external source links. Main story is stable management, photo/video health inspections and private independent expert input. No account required to browse events; no exhaustive/live feed claim.
- home.js/home.css: public homepage at / and #home is a one-screen "FEED ME CARROT" poster (Anton display type, horseshoe o, carrot illustration, Instrument Serif italic tagline) in cream #efe4d2, saddle brown #3b2a1e and olive #5f6f32; the carrot sits to the left of the left-aligned lettering. On screens over 900px wide and 700px tall the poster stays pinned (sticky) and the events section slides up over it as a rounded sheet (stacking sections). Nav order: Events, Join the barn, Log in. Story is only two points: 01 AI health detection (labelled "in development": no AI detection runs today; verified vets review every case) and 02 Transparent stable management. The events section below is an iOS-style month calendar (dots on event days, tap a day to filter, swipe or arrows to change month, smooth slide/pop/rise transitions, reduced-motion respected) beside a list of event cards. Display fonts load from Google Fonts with Impact/Georgia fallbacks. Public introduction works before auth readiness; private routes remain guarded and signed-in users go to their stable/profile setup.
- role-flow.js/role-flow.css: final overrides after profile-menu. All completed accounts land in Your stable. Equestrian setup asks own/work/independent affiliation, stored in the existing private profile snapshot; no licence needed. Optional reviewer application is for veterinarians only (role Veterinarian; registration details and experience); equestrians see a short note instead and never get a form. Account access is separate from reviewer approval; statuses come from the authenticated carrot_expert session RPC, never self-reported profile flags. Existing administrator manually checks qualifications and grants expiring category-specific access. No migration for this change.
- account.js: email/password signup, confirmation, Google OAuth client, profile after authentication, returning-user login. Google users do not need a separate Carrot password.
- cloud.js: Supabase Auth, owner-pinned API clients, revision-safe cartis_workspaces snapshots and private cartis-private media.
- workspace.js and notifications.js: horse workspace, daily logs/plans, reminders and time slots.
- sections.js/navigation.js: Stable, Research center, Auction and Back following the actual previous screen across sections.
- ai-consent.js: optional, separate owner and reviewer permissions for future training/evaluation, notice ai-use-v1, private server-side choice timestamps/audit receipts and later withdrawal. Migration 20261204_ai_use_consent.sql is installed live. Future dataset builders must enforce carrot_ai_permitted_examples flags on every export; this is only a permission gate, not dataset-quality approval or model activation. Legacy cases have no permission-gated dataset view yet. No retroactive opt-in or automatic training.
- case-deletion.js: creator-only recoverable deletion for research and legacy cases, private Recently deleted list and closed-case restore. Backend migration 20261203_case_deletion.sql is installed live; it guards RPC/media access and disables consent/reviews on deletion. Never restart review on restore or claim permanent erasure.
- photo-markup.js/photo-markup.css: optional uploader arrows, lines, circles and numbered pins on new case photos. Normalized pointer coordinates, undo/reset/original preview. Marked JPEG copies carry an uploader attribution strip and remain private; original device files are unchanged. No structured clinical labels or reviewer evidence are generated. No backend migration.
- experts.js/research.js: owner case intake, private anonymous-copy preparation, qualified vet reservation, independent second reviewer. Profile roles do not confer qualification or administrator permissions.
- horse-upload.js: optional photos/videos on Add/Edit horse, previews/removal, portrait choice, private gallery. Compressed photos stay in snapshots; video IDs resolve through owner-scoped IndexedDB and private cloud media manifests.
- discovery.js: country/city/discipline and next30/90 days, whole calendar year or custom inclusive date ranges. This is a selected catalogue, not an exhaustive live events feed.
- auction-availability.js: Coming soon; retains drafts, blocks trading/public buyer screens.
- profile-menu.js: sidebar-bottom avatar with only Your profile and Sign out.

Inter font, white/soft grey/charcoal/brown palette, compact text and soft rounded controls. Final style layers include stable-layout.css, horse-upload.css, events-layout.css, profile-menu.css, ui-refinement.css. Avoid banners, giant text, unnecessary CTAs, arbitrary divider lines and nested scrolling.

## Workflow and privacy decisions
Owner uploads a case. An eligible existing verified vet is reserved immediately and sees only opaque case metadata while anonymous evidence is pending. Administrator checks a separate anonymous copy before evidence access. First submission passes to a different qualified second reviewer, without exposing first-review notes or owner identity. My cases shows generic Submitted/In review/Complete progress and omits reviewer settings/privacy disclosure. Never invent privacy approvals, qualifications, findings, AI predictions, evaluation scores or clinical-validity claims.

Public/buyer media remains explicitly disabled. Keep listing-media verify_jwt=true, private buckets and existing RLS. Do not enable public sales/media or signed buyer URLs without authorization. Passport/UELN/AI extraction remain interface/plan-only; no identity backend or document-to-AI transmission is approved. No automatic training or diagnosis. Do not delete existing QA accounts/records without permission.

## Live backend status
The existing Supabase project feedmecarrot (reference odyzwnxidtxjughigycn) was resumed with owner approval on December 2, 2026. All three research migrations below were applied live in order. The eight function bodies were hash-checked against local sources, nine tables have RLS, all three app media buckets are private, and anonymous research RPC/raw-table access is denied. Four existing workspaces were preserved. Do not rerun the table-creation migrations.

Installed: 20261120_expert_review.sql, 20261201_research_case_workflow.sql, 20261201_research_assignment_reservations.sql. The owner designated an existing account as Research Center administrator on December 3, 2026; membership was verified in the private database. No experts have been verified yet. Bootstrap any additional administrator only from an explicitly authorized existing user UUID; never guess or self-grant. Vets need independently verified, expiring category-specific qualifications. See EXPERT_REVIEW_SETUP.md.

Email authentication is enabled. Google provider is disabled despite the client flow being wired. Read GOOGLE_AUTH_SETUP.md. Enter the Google client secret only in Supabase settings, and verify real Google login before claiming it works.

## Tests and deployment
`npm --prefix tests ci` then `node scripts/test.mjs`. Tests parse frontend code, validate asset references and run isolated account/media/navigation/reminder/research/SQL tests. No real credentials needed. The legacy cloud-transfer test was updated to the current save pipeline.

Vercel project feedmecarrot deploys static root via vercel.json. .vercelignore excludes tests, database/function source, docs and archives from hosted static assets. Preserve unrelated GitHub changes, avoid force pushes and verify the production domain's cache version. Frontend, schema migrations and Google provider configuration are separate work items.

## Handoff limits
Archive excludes local QA auth overrides, preview server, private uploaded media, local database state, credentials, node_modules and .vercel login/project state. Never publish the original local preview directory. Chat history is summarized here, not transferred automatically. Frontend was deployed to production on December 2, 2026 via Vercel CLI after owner login. GitHub was synchronized using owner-authorized GitHub CLI after the connector refused writes. See DEPLOYMENT_STATUS.md for the verified deployment and remaining access/provider setup.
