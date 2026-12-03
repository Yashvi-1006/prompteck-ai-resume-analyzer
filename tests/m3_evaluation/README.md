# Prompteck Milestone 3 Paired Evaluation Pack

This pack is designed for the SCSE4041 Milestone 3 requirement: compare the Milestone 1 baseline prompt with the final deployed prompt pipeline using about 10 identical inputs, including difficult/unusual cases, and show real scores.

## Files

- `test_inputs.json`: ten fictional resume/job-description pairs. Use each pair unchanged for both systems.
- `scoring_rubric.md`: three criteria, 10 points total, with anchor descriptions.
- `runtime_prompt_inventory.md`: current runtime prompts/settings transcribed from `ai-resume-system/src/lib/nlpEngine.ts`.
- `run_paired_evaluation.py`: calls the deployed final endpoint and the Gemini Developer API for the exact M1 baseline prompt. Saves raw JSON results and a blank human scoring CSV.
- Output directories are created under `runs/<UTC-run-id>/`. Do not commit personal data or API credentials.

## Prerequisites

- Python 3.10+ (standard library only).
- A deployed Prompteck app URL with the current code.
- A valid Gemini API key in your local environment.
- The deployed app must have `GEMINI_API_KEY` configured separately in its hosting environment.

## Run on macOS/Linux

```bash
export PROMPTECK_API_URL="https://your-deployed-app.example"
export GEMINI_API_KEY="YOUR_KEY_IN_LOCAL_ENVIRONMENT"
python tests/m3_evaluation/run_paired_evaluation.py
```

## Run on Windows PowerShell

```powershell
$env:PROMPTECK_API_URL="https://your-deployed-app.example"
$env:GEMINI_API_KEY="YOUR_KEY_IN_LOCAL_ENVIRONMENT"
python tests/m3_evaluation/run_paired_evaluation.py
```

Do not paste the API key into source code, a chat, or a committed file.

## Pairing logic

1. The runner calls the final `POST /api/analyze?nocache=1` endpoint first.
2. It reads `result.meta.model` if returned.
3. It calls the baseline Gemini API with that same model identifier where possible.
4. It saves both raw responses, status, actual model and errors.
5. It leaves all human score columns blank.

If the final pipeline fails before returning model metadata, the runner uses `BASELINE_MODEL_IF_FINAL_FAILED` (default `gemini-4-hydrogen`) and marks the model pair as not matched/unknown. A failed call is preserved as a failure; do not delete it.

Set `BASELINE_MODEL_IF_FINAL_FAILED` if you need to specify another baseline model, and `M3_HTTP_TIMEOUT_SECONDS` or `M3_PAUSE_SECONDS` to adjust timeouts/pacing.

## Important comparison note

The M1 baseline prompt has no defined model ID, temperature, schema or system instruction in the source document. To make the comparison as controlled as the available source allows, this runner uses the exact baseline instruction on the same model reported by the final run for each test whenever possible. The final application retains its actual runtime settings. This is a comparison of the M1 prompt approach against the final application pipeline, not an isolated experiment that holds every generation setting constant.

The app's own match score (0–100) is not an evaluator score. Use the 10-point scoring rubric in `scoring_rubric.md` for baseline and final output quality.

## After running

- Open every raw `M3-XX.json` record.
- Complete `run_manifest.csv` scores manually using the rubric.
- Ideally have two evaluators score independently, then reconcile.
- Report averages only across successfully paired cases; show failures separately.
- Retain failures, caveats and any model mismatch.
- Do not claim that a local harness result is a live Gemini evaluation.

## M3 Phase 2 — P4 factual-grounding guard

P4 now receives only experience bullets and project descriptions that P1 extracted and that can be matched back to the original resume text. It does not receive a fallback excerpt from the full resume, the skills list, or the job description as evidence. A deterministic eligibility filter also removes intent/objective summaries and explicit absence statements even when P1 misclassifies them as project/experience text. When no eligible project/experience evidence exists (as in M3-05), the P4 model call is skipped.

The application validates every proposed rewrite against its exact source bullet. Every word token must remain present in the same order; no word may be added, removed, swapped or replaced. The guard also explicitly rejects new numbers and all bracketed metric placeholders. A blocked rewrite falls back to the exact original bullet. The validator also prevents a generated explanation or requirement label from being displayed as unverified model text.

Run the deterministic regression suite (no Gemini API key required):

```bash
node --test tests/m3_evaluation/p4_guardrails.test.mjs
```

The suite covers the four observed failure patterns: M3-02 (invented Python/PyTorch/SQL pipeline for a design candidate), M3-05 (bare cloud keywords and no project/work history), M3-08 (invented CDN/Go monitoring/uptime claims), and M3-10 (invented debugging/optimization/SQL/testing/metric claims). The test strings are copied from the actual uploaded run outputs. It also tests conservative edits, preservation of negation, and unsupported numeric claims.

The guard is intentionally conservative: it currently permits punctuation, capitalization and whitespace edits only. Substantive paraphrasing is blocked because a lexical checker cannot reliably prove semantic equivalence. It prefers retaining a source bullet over making a fluent but unverifiable rewrite.

### Preview smoke test

The GitHub Actions workflow also attempts a live, non-blocking smoke test against the branch's Vercel Preview deployment:

```bash
PROMPTECK_PREVIEW_URL="https://your-branch-preview.example" node tests/m3_evaluation/p4_preview_smoke.mjs
```

The script submits M3-02, M3-05, M3-08 and M3-10 through `POST /api/analyze`, then verifies that returned P4 bullets preserve exact source word tokens and contain no unsupported placeholders. M3-05 must report `meta.p4SkippedNoEvidence=true`.

When Vercel Preview Protection is enabled, set a repository Actions secret named `VERCEL_AUTOMATION_BYPASS_SECRET` to the corresponding Vercel protection-bypass secret. Do not put this value in source files or commit it. The workflow marks the live preview step as non-blocking because a Vercel access gate or transient Gemini API availability issue is separate from deterministic P4 unit/CI validation.

**Latest live preview result (3 December 2026):** The updated branch-preview URL reached `POST /api/analyze`, so the prior deleted-deployment/404 and Vercel login-page issues were no longer present. The latest smoke request returned HTTP 500 with a Gemini upstream high-demand response on M3-02. This is a transient model-service failure, not a P4 factuality assertion failure. The four-case live smoke did not complete, so do not report it as passed. The workflow's live step uses `continue-on-error: true`; therefore the overall green job does not prove that the live smoke passed. Retry the workflow when Gemini service demand has subsided and retain the new run output.


## Updated paired evaluation using the previous run

Use `run_updated_paired_evaluation.py` when a previous M3 run exists and you need to evaluate the current deployed final application without unnecessarily repeating successful baseline calls.

The script accepts either the original previous-run ZIP or its extracted folder. It:
- evaluates the current deployed application on all 10 unchanged test inputs;
- reuses a previous successful M1 baseline response only when its model identifier exactly matches the model reported by the current final response;
- reruns the baseline on the current final model when no reusable matching response exists, including previous failures such as M3-03 and M3-07;
- preserves previous baseline outputs without marking a valid pair when the current final request fails;
- saves new raw JSON records, a run summary and a blank human-scoring manifest; it does not generate evaluator scores.

### Windows CMD example

Place `20261202T234547Z.zip` somewhere accessible, then run:

```cmd
git switch m3/clean-release
git pull origin m3/clean-release
set "PROMPTECK_API_URL=https://your-current-vercel-preview.example"
python tests\m3_evaluation\run_updated_paired_evaluation.py --previous-run "C:\path\to\20261202T234547Z.zip"
```

When prompted, enter the Gemini API key, then the Vercel protection bypass secret for the protected Preview deployment (press Enter at the second prompt only when bypass is not required). Both inputs are hidden. Never paste either secret into source files, commit them, or share them in chat. The output is created under `tests/m3_evaluation/runs/<run-id>_current_final/`.

Only rows marked `valid_pair=YES` are model-matched pairs. Review the raw outputs and complete the scoring columns manually using `scoring_rubric.md`. Do not compare the app's own match score with the 10-point evaluator score.
