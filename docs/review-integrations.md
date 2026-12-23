# Review integrations

## Static analysis

`.codacy.yml` excludes build/dependency artifacts without suppressing source or tests.
`.deepsource.toml` identifies TypeScript tests and enables JavaScript/TypeScript analysis
(React in the client). The API also enables Dockerfile analysis.

These files do not install the GitHub Apps. Install Codacy Production and DeepSource
on only `Pizeth/pharmacy-client` and `Pizeth/pharmacy-api`, activate each repository,
and confirm a completed baseline scan. Keep Codacy status checks enabled: public
repository analysis depends on them. For DeepSource, keep TOML configuration enabled.
Do not make a new check required until its baseline and first PR analysis succeed.
Do not enable paid trials, AI credits or automatic formatter/fix commits during setup.

## Review policy

CodeRabbit remains the primary reviewer. Its latest setup-PR comments state that automatic reviews are skipped for repositories with fewer than ten stars. Request CodeRabbit and Qodex manually only after CI and all other applicable checks and reviews are green on the latest commit. The Stage 1 gate also applies to same-repository PRs targeting master that are marked ready for review when STAGED_PR_REVIEW is enabled. For fork PRs, verify CI and the other applicable checks and reviews on the latest commit. Batch fixes and recheck those results after each push. Before merging, confirm both CodeRabbit and Qodex reviewed the latest commit and resolve all valid findings. After each push, repeat the review process for the new commit. Batch development in draft PRs
and request review after a coherent update; avoid repeated review requests during
provider cooldowns. Backup findings are suggestions to verify, not permission to
bypass CI or merge unresolved authorization concerns.

Configure diffray, cubic and Sourcery as manual/label-gated backups where their
current dashboards support it. Disable duplicate summaries and automatic fixes.
LlamaPReview reviews non-draft opening/ready events rather than every push; its
hosted limit is currently three attempts per repository per UTC day, with a shared
capacity limit. Check the provider's current settings before assuming a bot is
manual-only. Record the verified trigger and first successful review after setup.

PR-Agent requires a separately configured model-provider key. Use a repository
Actions secret (`PR_REVIEW_OPENROUTER_KEY`) and a supported model;
never commit or paste the key. A manual workflow must restrict callers to trusted
maintainers, pin its action and runtime, and never execute PR code with secrets.
BYOK removes the hosted-review quota, not the model provider's limits or costs.
Do not add a workflow that claims to run until the key and model are available.

## Setup status

The following is an operator-observed dashboard snapshot from 7–8 November 2026, not a result established by adding these configuration files. As of 7 November 2026, Codacy, DeepSource, diffray, cubic, LlamaPReview and Sourcery GitHub Apps are installed on the two named repositories. Codacy has both repositories activated and API baseline results are visible. DeepSource was activated on both repositories on 8 November 2026 using dashboard analyzer settings after the onboarding generator stalled. Both persisted CODE ANALYSIS ACTIVE and started their first baseline analysis. The client enables React, NodeJS, Browser and Jest; the API enables NodeJS, Jest and Docker. Diffray dashboard GitHub sign-in remains stalled. Sourcery baseline scans completed (findings require triage). Cubic account displays a seven-day introductory trial with no payment method. Its current subscription documentation confirms fallback to the free plan and a separate public-repository fair-use allowance; no paid plan was selected. No payment details were supplied.
Runtime review triggers must be verified separately for each
repository. No coverage reporter token is required for source analysis; coverage
upload can be added later with its own restricted secret.

## References

- https://docs.codacy.com/repositories-configure/codacy-configuration-file/
- https://docs.codacy.com/faq/troubleshooting/why-isnt-my-public-repository-being-analyzed/
- https://docs.deepsource.com/docs/platform/reference/core-analyzers
- https://docs.deepsource.com/docs/platform/reference/billing
- https://github.com/apps/llamapreview
- https://docs.sourcery.ai/reviews/configure/
- https://github.com/The-PR-Agent/pr-agent

## Verified backup settings

- Sourcery: automatic reviews require the sourcery-review label; manual @sourcery-ai review remains available. Summaries, review guides, tips and automatic approvals are disabled. Draft reviews remain off.
- cubic: head-branch ignore glob ** skips automatic reviews while manual mentions remain available. Incremental automatic reviews and draft reviews are off, sensitivity is Medium, automatic fixes and approvals are off. Use @cubic-dev-ai review this pull request when a backup is needed.
- LlamaPReview: installed on both repositories; opening/ready non-draft event behavior follows its hosted defaults. First completed review remains unverified.
- PR-Agent: the secret name is verified in both repositories. The manual-review workflow uses a pinned container and the OpenRouter Free Models Router. Live acceptance is tracked in the setup PRs.

## Historical PR-Agent Gemini key setup

1. Create a dedicated Gemini API key in Google AI Studio: https://aistudio.google.com/api-keys
2. In each repository, open Settings > Secrets and variables > Actions > New repository secret.
3. Set the name to `PR_AGENT_GEMINI_API_KEY` and paste the key only in GitHub's secret value field.
4. Tell the maintainer the secret has been saved; do not put its value in chat, source, application env files, or workflow logs.
5. The manual workflow maps this secret to `GOOGLE_AI_STUDIO.GEMINI_API_KEY` and selects a supported `gemini/...` model. `GITHUB_TOKEN` is supplied automatically by Actions.

Use a separate key per repository if independent rotation is useful. Provider quotas still apply. See https://ai.google.dev/gemini-api/docs/api-key and https://github.com/The-PR-Agent/pr-agent/blob/main/docs/docs/installation/github.md .

## Run the PR-Agent backup

On a non-draft pull request from a branch in this repository, an explicitly allowlisted maintainer (currently Pizeth)
adds the `pr-agent-review` label. One review is requested; pushes do not trigger it.
To review a later revision, wait for completion, remove the label, and add it again.
Fork PRs and requests by other actors are intentionally skipped. The Actions job
checks that the secret is configured without printing its value. It has read-only
source permission and write access only to issues/PRs for review output.

The workflow is defined on the trusted base branch (`pull_request_target`). Both the original actor and the rerun actor must be allowlisted. Unrelated labels have separate concurrency groups, so they cannot displace a queued review.

The workflow does not check out or execute pull-request code, rewrite descriptions,
or run automatic code suggestions. It pins the Docker runtime by digest. Review
findings still require verification and do not replace CI or authorize a merge.
If the model/provider quota fails, the job must be investigated rather than treated
as a successful review. No fallback model is configured, avoiding unexpected usage.

## Verification evidence and remaining gates

Dashboard observations are separate from repository configuration and may change.
Installed-app access is visible to account administrators at https://github.com/settings/installations .
Activated repositories can be checked at https://app.codacy.com/organizations/gh/Pizeth/repositories ,
https://app.deepsource.com/gh/Pizeth/pharmacy-client and https://app.deepsource.com/gh/Pizeth/pharmacy-api .

- Client live acceptance succeeded and posted a review: https://github.com/Pizeth/pharmacy-client/actions/runs/42423574365 . The review's claim that Gemini 3.8 Flash is invalid is contradicted by that same run's successful inference and the upstream Gemini configuration example.
- API acceptance reached inference but first timed out, then received provider HTTP 503 high-demand responses: https://github.com/Pizeth/pharmacy-api/actions/runs/42425082191 . These failures correctly produced a failed job. The final API acceptance succeeded and posted a review with no major issues: https://github.com/Pizeth/pharmacy-api/actions/runs/42428326425 . Secret presence alone was not treated as acceptance.
- Both workflows allow 300 seconds per model request while retaining a 15-minute job limit. Model fallbacks remain disabled.
- The trusted caller list is explicit rather than comparing the caller with a repository owner that could be an organization. Review that list when maintainers change or repositories transfer.
- Installing these apps does not resolve baseline findings or establish merge readiness. See client PR 58 and API PR 14 for current checks and acceptance status.

## Qodex and full-baseline follow-up (8 November 2026)

Operator-observed settings: both public repositories are linked to the Qodex project.
Automatic reviews and approvals are off; use `@qodex-ai review` when a backup is needed.
Minor correctness findings are posted; lower-severity style notes are grouped. The
existing free plan is selected. No application credentials or Codex tokens were shared.
Do not treat a neutral check as a clean review: inspect its title for incomplete,
provider-refusal or rate-limit results.

DeepSource whole-master baselines completed on client `2c78673` (1491 findings) and
API `4a32f21` (428 findings: 425 JavaScript/TypeScript and 3 Docker). Baseline quality
gates fail because of findings; this differs from a scanner crash. Codacy's client
whole-master rerun completed without tool errors and lists 1279 findings. Its initial
944 count was partial. API ESLint exposed three bundled plugin crashes; the operator
approved an API-only copy of the default coding standard disabling only
`security-node/detect-unhandled-async-errors` and
`security-node/detect-improper-exception-handling`, and
`security-node/detect-unhandled-event-errors`. All other patterns are retained;
the client keeps the original standard. Restore these rules after the plugin is fixed.
The corrected API master scan completed in two minutes without analyzer errors
(ESLint: 19 seconds), listing 306 baseline findings: 162 security, 119 error prone,
22 best practice and 3 compatibility. The API-only standard retains 33 tools and
2618 patterns; the unchanged client standard retains 2621 patterns. These are
findings to triage, not 306 confirmed defects or a claim of zero baseline issues.

Whole-repository analysis covers supported source languages, not every byte. Codacy
Cloud skips files above 150 KB, including the client SVG component
`src/components/icons/socials/mcs.tsx` and the API's auto-generated
`src/dicebear-styles.map.ts`. The SVG passed separate local ESLint analysis; this is
not a Codacy result. Large lockfiles and profiling JSON are also above that limit.
Coverage reports have not been uploaded; displayed zero coverage does not establish
actual test coverage. Existing baseline findings require a separate, prioritized
triage rather than suppressing all warnings to make the baseline green.

Source results: https://app.codacy.com/gh/Pizeth/pharmacy-client/dashboard ,
https://app.codacy.com/gh/Pizeth/pharmacy-api/dashboard ,
https://app.deepsource.com/gh/Pizeth/pharmacy-client and
https://app.deepsource.com/gh/Pizeth/pharmacy-api . These observations are dated
8 November 2026; they are not evidence for an earlier calendar date.

### Staged review workflow

`Staged PR review` runs on same-repository, ready-for-review PRs targeting
`master`. Both staged and Robin review workflows use pull_request with same-repository guards. The default-branch ruleset requires CODEOWNERS approval for workflow changes once the CODEOWNERS file is on the default branch. Pull-request workflows execute the PR revision, so their success alone does not independently attest to the base-branch review policy. For PRs that change review workflows or CODEOWNERS, a trusted maintainer must inspect the changes against the base-branch policy and confirm each expected check actually ran on the current head before requesting final reviews. A CODEOWNER cannot approve their own PR. Pizeth is the sole CODEOWNER; when Pizeth authors a PR that requires code-owner approval, the approval gate cannot be satisfied until the repository owner explicitly changes the reviewer arrangement or the ruleset. Robin uses a separate same-repository pull request workflow and reviews the diff with repository tools disabled. The final gate requires a successful Robin run and job on the latest commit. PR-Agent
uses its existing pinned container in review-only mode. PR-Agent uses the OpenRouter Free Models Router, while Robin uses the fixed nvidia/nemotron-3.5-lightning:free endpoint. If either free route is unavailable, the review can fail and the final gate stays closed. The label-triggered PR-Agent workflow uses the same free route.

The final job waits for the stage-one jobs, Backend CI, DeepSource JavaScript and Docker, and Codacy.
It verifies Codacy by check name and GitHub App ID. Only a successful result
counts. It also checks outstanding
change requests. After it passes, confirm the PR head is current and request each final reviewer once using its review comment command.
If a service is delayed past the gate timeout, rerun the failed Stage 1 job.
If a final reviewer left a changes-requested review on an earlier commit,
a maintainer with dismissal permission must verify the findings are fixed
on the latest commit and dismiss that stale review with a reason. Then rerun
the Stage 1 gate on the latest commit, where applicable, before requesting
final reviews again. Unresolved findings continue to block the request.

Repository setup:

1. Add the OpenRouter key as the Actions secret `PR_REVIEW_OPENROUTER_KEY`.
   Both review jobs send PR diffs to OpenRouter.
2. After this workflow is on `master`, set the Actions variable
   `STAGED_PR_REVIEW` to `enabled` and validate on a same-repository PR.
