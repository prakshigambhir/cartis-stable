# Deployment status - December 2, 2026

Frontend is LIVE at https://feedmecarrot.vercel.app/.
Vercel deployment: dpl_BnYSsfQbEHp6sW8UiKKXfL2zhFHc, READY, production alias verified. Production HTML and 43 referenced public assets matched the release; cache version uipolish1. Private fixtures, tests, database scripts and .env.local return 404. All 21 shipping test suites passed before release.

Supabase project odyzwnxidtxjughigycn was resumed with the owner's approval. Applied the three missing migrations in order: 20261120_expert_review.sql, 20261201_research_case_workflow.sql and 20261201_research_assignment_reservations.sql. All eight deployed function bodies exactly match local source hashes. Verified nine research/expert tables have RLS, all three app media buckets are private, raw research table access is revoked and anonymous research RPC access is denied. The four existing workspace records remain intact. Public-media settings were not changed.

The owner-designated existing administrator was enabled and verified on December 3, 2026. Research onboarding still needs independently verified veterinarian/reviewer accounts. No user privileges or medical findings were fabricated. Email authentication is enabled and its settings endpoint responds successfully. Google provider is disabled and needs separate OAuth client configuration.

This release synchronizes the current frontend, research migrations, tests and handoff documentation with GitHub main at https://github.com/prakshigambhir/cartis-stable. GitHub CLI was authorized by the owner as prakshigambhir. Remote main was checked for concurrent changes before a normal fast-forward push; no workflow files are changed. Verify the remote release before any future deployment and never force-push.

The Supabase project's display name is now feedmecarrot. Its immutable project reference and the app connection remain odyzwnxidtxjughigycn.

## Photo markup release - December 3, 2026
Adds compact uploader photo markup to Research center > New case: arrow, line, circle, numbered marker, undo, reset and original preview. Submitted marks are baked into an attributed private JPEG copy; source files on the user's device are untouched. Submitted evidence stays immutable, existing private storage/anonymous-copy preparation/reviewer evidence rules are unchanged, and videos remain supported without photo tools. Cache version photomarkup1. All 22 test suites passed; local desktop/mobile drawing, original preview, undo, submission and reopening were verified with fictional QA data only. No schema or role changes in this release.

## Creator deletion release - December 3, 2026
Installed 20261203_case_deletion.sql in the existing Supabase project. Verified both deleted_at columns, anonymous RPC denial, authenticated RPC grant, four unchanged stable workspaces and all five affected function source hashes against tested code. No production cases were deleted. Adds creator-only Delete case confirmation, Recently deleted and Restore for new/earlier cases. Restore keeps reviews closed. Cache casetrash1. All22 test suites pass, including owner/admin/outsider boundaries, list/detail/media denial, retained feedback, legacy cases and closed restoration. Local fictional-case UI delete/restore workflow verified end to end.

## AI-use permission release - December 4, 2026
Installed20261204_ai_use_consent.sql; verified RLS, anonymous RPC denial, no raw client access to permissions/dataset gate, zero retroactive permission records and five existing workspaces preserved. Deployed consent function source matches tested MD5 9035df2b8d9d142e334b825b40ffecde. New case intake has optional training/testing choices; reviewers independently choose contribution use; case participants can later withdraw. No model training or external AI transmission. All22 suites pass, including versioned permission, separate contributors/purposes, private access and withdrawal gating. Local fictional-owner submission/save/withdraw UI verified without changing review status. Cache aiconsent1.

## Public homepage release - December 4, 2026
Added a public introduction at / and #home with one horse photograph, brief stable/research/events explanation and login/signup links. Auth-form logo links home. Public page does not depend on Supabase availability and contains no private records; private-route guards and signed-in role/profile redirects are preserved. Cache publichome1. All23 test suites pass, including homepage/auth guard regressions. Local desktop and390px mobile UI inspected; login, signup and return-home links verified. No backend or data changes.

## Homepage events and story - December 4, 2026
Public homepage now includes real selected event listings, location/30-day/90-day/current-year filters, ongoing/past status, safe source links and FEI calendar fallback. Public filters are independent of private stable data. Loading/error/retry/empty states and stale-navigation isolation are handled. Main introduction focuses on running a stable, capturing health inspection evidence and getting private independent expert input. Checked current December WEC series and London dates against official event sites; per-event checkedOn updated for those three entries only. No exhaustive/live-calendar or automated-diagnosis claims. Cache homeevents1. All24 suites passed; desktop/mobile browse, country/year/empty filters inspected locally. No backend/data/permission changes.

## Horseshoe wordmark - December 7, 2026
Uses feedmecarrot across public header/footer, login/signup/profile setup and sidebar, with a vector horseshoe replacing the o. Shared helper, accessible full-name labels, responsive sizing and neutral/brown palette. Cache horseshoebrand1. All24 suites pass; local desktop/mobile home and login branding inspected. No workflow, backend, auth or data changes.


## Role-flow release — December 8, 2026
Published to GitHub main on top of the poster homepage (bc6f9a1); Vercel deploys main automatically. Includes the horseshoe wordmark (originally 96d7af7) and role flow (originally b27ea7f). Cache roleflow2.

Equestrian profile setup asks whether they own a stable, work at one or ride independently. No licence field. All completed accounts land in Your stable. Reviewer application is optional: equine professionals provide background and experience, vets provide registration details. Explicit not-requested/pending/approved/expired/not-approved/suspended states use the existing authenticated backend; a role alone grants no review access. Existing Research Center administrator checks credentials manually. Back and profile Cancel follow the actual previous screen across sections. Failed profile saves restore prior state. No schema, role grants, public access or Google provider changes.

All 25 shipping suites passed. Local fictional-account browser checks covered equestrian setup without a stable/licence, stable landing, optional application, pending status, Back from application and profile Cancel. No production records were used or changed.

## Poster homepage - December 8, 2026
One-screen "FEED ME CARROT" poster homepage (cream, saddle brown, olive; horseshoe o; carrot illustration; 01-04 strip), published as bc6f9a1 before the role-flow release. Events, auth routes, private-route guards unchanged. Google Fonts (Anton, Instrument Serif) with system fallbacks. 23 suites passed; expert-review and research-workflow need @electric-sql/pglite, which could not be installed offline (code unchanged).

## Homepage focus and vet-only reviewing - December 8, 2026
Published to main (0fcd5ea); production verified serving cache vetonly1. Homepage: tighter horseshoe spacing in CARROT, Join the barn before Log in, story reduced to AI health detection (marked in development) and transparent stable management, interactive calendar for events (tap a day, swipe or arrows between months, smooth transitions) with lighter event cards. Reviewer applications are veterinarian-only in the UI; equestrians see an explanation, no form. Backend unchanged (it still accepts the legacy Equine professional role for existing records). Cache vetonly1. 23 suites pass; the two pglite suites could not run offline.

## Stacking homepage - December 8, 2026
Carrot moved inside the left margin with bites (top and side) revealing FEED ME behind it, subtitle removed, poster pinned on desktop while the events sheet slides over it (stacking sections), phone spacing and type sizes adjusted. No backend or auth changes. Cache stack1. 23 suites pass; the two pglite suites could not run offline.

## Calendar ranges and eating animation - December 8, 2026
Events calendar supports start/end date ranges; homepage title and carrot compacted with subtitle restored, two-point story resized, logo/carrot/text share one left margin; carrot-eating animation on load (bites appear one by one, carrot wobbles; off for reduced motion). No backend or auth changes. Cache rangebite1. 23 suites pass; the two pglite suites could not run offline.

## Internal app redesign - December 9, 2026 (published to main 13df1d5; production verified serving round1)
Homepage untouched. Local commits on top of live rangebite1: reviewer form type sizes (formtype1); Back always returns to Your stable and vets see linked cases locked until approved (vetqueue); app-theme.css homepage palette for signed-in pages (theme1); experience.js/css one-screen interactions (onescreen1):
- Your stable is a photo gallery of the user's horses (title only, no subtitles). Tapping a horse morphs its photo into a full-screen sheet (View Transitions, reduced-motion safe) with Routine, Care and Training & updates; Edit opens the existing routine/quick-entry/health panels. Escape or × closes.
- Research center > New case is a full-screen camera: take/choose a photo or video, draw on it with the existing markup tools, then type the observation and the question for the vet. Stored as the existing description field ("observation\n\nQuestion for the vet: question"); same create_case payload keys, permission still required.
- Vet review of an approved case opens the evidence full screen; the owner's observation then their question pop in like notifications (auto-minimise on phones, tap to reopen); the unchanged review form sits in a Write your review drawer.
- Follow-up: no dark theme (camera and review are cream) and no heavy Anton type inside the app; titles and horse names use upright Instrument Serif. Homepage unchanged.
No backend, schema, permission or Auction changes. Spacing pass: one edge margin per screen (24px desktop, 20px phone), close buttons aligned with content edges, true-centred top bar titles, phone drawing tools fit the screen, review drawer no longer overlaps the pop-ups. Photos: Add/Edit horse has Take a photo and Choose from library (same private upload pipeline and limits); each horse sheet shows a Photos gallery with a full-screen viewer and an Add photos tile. Pop-up windows (Add horse etc.) now have the same rounded corners and round close button as the cards. Cache round1. 25 suites pass (new experience.mjs); the two pglite suites could not run offline.

## Homepage stacking on phones - December 10, 2026 (published, verified stackphone1)
The events sheet now slides up over the pinned poster on phones and short screens too (sticky hero with --hero-pin set by fmcHeroPin). Desktop layout unchanged. Cache stackphone1.

## Launch check - December 10, 2026 (published c95cae5, production verified serving launch1)
Case titles show the observation then the question for the vet on its own line (new cases store the title as two lines; older one-line titles are split when shown). Continue with Google was briefly hidden, then restored on request (google1); while the provider is off, account.js shows an unavailable message instead of opening Google. View-transition promise rejections are silenced. Click sweep of every in-app button on desktop and phone: no page errors. Cache launch1.

## December 10, 2026 (published d968e28, production verified serving chomp1)
Google provider enabled by the owner; verified the button opens Google's account chooser with redirect to the Supabase callback. Homepage carrot eating sway softened (max ~1.1° instead of 3°, smooth ease). Cache chomp1.
