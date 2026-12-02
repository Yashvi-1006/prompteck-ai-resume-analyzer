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
