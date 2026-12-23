# Backend development rules

## Codex Scope & Token Discipline

- Start searches in the directory the task concerns (e.g. `src/modules/<name>` or `prisma/`). Widen to `src/` only to trace callers or shared code; exclude `archive/`, `packageold/`, generated files and lockfiles from routine searches. Inspect specific excluded files when needed for dependency migrations, build failures or historical references.
- Read relevant documentation when this file or the prompt points to it, or when needed to complete the task.
- While iterating on runtime changes, run `npx tsc --noEmit` and targeted specs (`npm test -- --runInBand <spec-path>`). Run full `npm test` and `npm run build` and other required checks before shipping runtime changes. Repeat checks affected by later edits.

## Branches, review, and deployment

- Develop on a `codex/` feature branch and open a pull request targeting `master`.
- Never push feature changes directly to `master`; merging master deploys to Northflank.
- Request CodeRabbit and Qodex manually only after CI and all other applicable checks and reviews are green on the latest commit. The Stage 1 gate also applies to same-repository PRs targeting master that are marked ready for review when STAGED_PR_REVIEW is enabled. For fork PRs, verify CI and the other applicable checks and reviews on the latest commit. Batch fixes and recheck those results after each push. Before merging, confirm both CodeRabbit and Qodex reviewed the latest commit and resolve all valid findings. After each push, repeat the review process for the new commit.
- Do not bypass failing or pending checks. Merge only when the user has authorized it.
- For frontend/backend contracts, document whether the API change has been deployed.

## Uploads and document tracking

- Reuse the existing R2 service; do not introduce a parallel storage integration.
- Document attachment mutations require current database authorization and optimistic version checks.
- An upload that cannot be linked must be removed from storage; preserve the original mutation error.
- Never exempt uploads from scanning based only on filename or browser MIME type.
- Only re-encoded PNG/JPEG/WebP images and checked inert UTF-8 plain text may skip VirusTotal.
- Office files, PDF, SVG, archives, executable/script formats, unknown types, and mismatches remain scanned. Scanner failure must fail the upload.
- Keep external scan/storage calls outside database transactions. Do not add tests that upload real documents or contact VirusTotal.