# Private research cases: production setup

This document describes the current owner -> veterinary review -> independent second review workflow. Installing the frontend does not install the database functions.

## Existing project and data

Use the existing project odyzwnxidtxjughigycn. It was paused and the owner authorized resuming it on December 2, 2026. The three migrations listed below were applied live on December 2, 2026. All eight function bodies match the tested source, nine tables have RLS, three app buckets remain private, and four existing workspaces were preserved. No administrator or expert privileges were granted. Confirm project/database health before any further SQL. Run outputs/carrot-supabase-preflight.sql from the original workspace, or inspect equivalent table/function/bucket metadata. Do not recreate the project, replace data or blindly rerun table-creation migrations.

Apply only missing migrations, in order:
1. database/migrations/20261120_expert_review.sql (expert qualifications and legacy review infrastructure)
2. database/migrations/20261201_research_case_workflow.sql (owner photo/video intake, private derivative evidence, two review rounds)
3. database/migrations/20261201_research_assignment_reservations.sql (immediate existing-vet reservation, evidence still locked pending preparation)

The first two migrations create tables and are not rerunnable. Stop and inspect if a partial installation exists. The third replaces functions and reconciles existing waiting cases.

## Workflow and access

- Any signed-in owner with documented permission can create a private case, upload a photo (up to8MB) or MP4/WebM video (up to50MB/5minutes), and describe the concern. Research/training permissions are separate and off by default.
- Submission reserves a verified, unexpired, category-qualified existing veterinarian account. No new vet account is created; the vet signs in to their existing account and opens Research center -> To review.
- Until preparation is approved, the vet sees only opaque case metadata and Assigned / anonymous copy pending. Original media, descriptions and owner identity remain inaccessible.
- An authorized administrator checks the description and creates a separate anonymous review image. Images can be masked and re-encoded. Videos require a separately edited, checked copy with identifying frames/audio/metadata removed. No automatic video anonymization is claimed.
- Approval unlocks the checked copy for the assigned vet. The first submission automatically assigns a different qualified reviewer. Owner, preparer, administrators and previous reviewers are excluded from independent review. The second reviewer cannot see the first input.
- Owners see Submitted / In review / Complete and submitted feedback. Cancelling stops future reviewer access while retaining private records and already completed feedback.

## Administrator and expert verification

No person receives administrator privileges through a profile role. An explicitly authorized existing Carrot user's UUID must be bootstrapped by a database operator in carrot_expert_admins. Do not infer or guess the account. Credentials are independently checked for role/category and expiry. No automatic verification, diagnoses, model training, evaluation scores or clinical-readiness claims are included.

## Privacy controls

Raw tables have RLS and revoked client access. Authenticated carrot_expert/carrot_research RPCs enforce ownership, qualification, assignment and case state. Media buckets stay private; review responses do not include source media paths or owner identifiers. No public or signed buyer URLs are added. Keep listing-media verify_jwt=true and preserve the owner's disabled public-media choice. No passport/UELN backend or AI extraction setup is authorized by this update.

## Verification

Run npm --prefix tests ci and node scripts/test.mjs. Use explicitly designated non-sensitive QA material for end-to-end production checks. Do not fabricate privacy approvals or clinical observations, grant unknown users roles, or delete old QA accounts/records. Google sign-in is a separate provider setup documented in GOOGLE_AUTH_SETUP.md.

## Creator deletion (installed December 3, 2026)
Migration 20261203_case_deletion.sql adds deleted_at and authenticated carrot_case_trash RPC. Only the creator can delete or restore, including earlier-format cases. Deleted cases are omitted from lists and cannot be opened or read through storage policies, including by administrators. Review consent is disabled and pending assignments are revoked. Private records, original media and completed feedback are retained for recovery, not permanently erased. Recently deleted is visible only to the owner. Restore returns a closed/cancelled case without restoring review or model-use consent. The migration patches existing function bodies in place using checked textual anchors and aborts transactionally if those anchors differ; do not rerun it or replace guarded functions with older versions.

## AI-use permission (installed December 4, 2026)
Migration20261204_ai_use_consent.sql adds private RLS-protected current choices, timestamped versioned receipts in the existing audit log, and authenticated self-service consent RPC. Owner choices cover only a privacy-checked anonymised case copy; reviewers separately choose use of their own notes/marked regions. Training and model evaluation are separate, optional and default false. Existing booleans without a current ai-use-v1 receipt are insufficient. Participants can withdraw future use without cancelling clinical review. Deletion/cancellation continue to exclude cases; restoration does not restart permission. Withdrawal does not promise removal of influence from models already trained. No model runs, training, third-party transmission, dataset export, model-quality criteria or automatic activation is implemented here.
The backend-only carrot_ai_permitted_examples view gates new-workflow completed independent reviews with checked media and both participants' current same-purpose permission. Builders must select the appropriate training_allowed/evaluation_allowed flag, recheck at export, and separately enforce dataset quality, diversity, reference-label approval and model-evaluation requirements. The view contains no raw image/video/notes and is not granted to public clients. Legacy cases can record/withdraw choices but are excluded from this new-workflow permission view until a separate, reviewed export design exists. Never bypass the gate by reading legacy case booleans alone.
