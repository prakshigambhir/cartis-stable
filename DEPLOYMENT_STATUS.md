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
