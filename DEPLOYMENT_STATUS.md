# Deployment status - December 2, 2026

Frontend is LIVE at https://feedmecarrot.vercel.app/.
Vercel deployment: dpl_BnYSsfQbEHp6sW8UiKKXfL2zhFHc, READY, production alias verified. Production HTML and 43 referenced public assets matched the release; cache version uipolish1. Private fixtures, tests, database scripts and .env.local return 404. All 21 shipping test suites passed before release.

Supabase project odyzwnxidtxjughigycn was resumed with the owner's approval. Applied the three missing migrations in order: 20261120_expert_review.sql, 20261201_research_case_workflow.sql and 20261201_research_assignment_reservations.sql. All eight deployed function bodies exactly match local source hashes. Verified nine research/expert tables have RLS, all three app media buckets are private, raw research table access is revoked and anonymous research RPC access is denied. The four existing workspace records remain intact. Public-media settings were not changed.

Research onboarding still needs an explicitly designated existing administrator account and independently verified veterinarian/reviewer accounts. There are currently zero research admins and zero verified experts. No user privileges or medical findings were fabricated. Email authentication is enabled and its settings endpoint responds successfully. Google provider is disabled and needs separate OAuth client configuration.

This release synchronizes the current frontend, research migrations, tests and handoff documentation with GitHub main at https://github.com/prakshigambhir/cartis-stable. GitHub CLI was authorized by the owner as prakshigambhir. Remote main was checked for concurrent changes before a normal fast-forward push; no workflow files are changed. Verify the remote release before any future deployment and never force-push.

The Supabase project's display name is now feedmecarrot. Its immutable project reference and the app connection remain odyzwnxidtxjughigycn.
