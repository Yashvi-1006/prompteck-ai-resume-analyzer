import { readFile } from "node:fs/promises";

const baseUrl = (process.env.PROMPTECK_PREVIEW_URL ?? "").replace(/\/+$/, "");
if (!baseUrl) throw new Error("PROMPTECK_PREVIEW_URL is required.");

const inputUrl = new URL("./test_inputs.json", import.meta.url);
const inputSet = JSON.parse(await readFile(inputUrl, "utf8"));
const targetIds = ["M3-02", "M3-05", "M3-08", "M3-10"];
const selected = inputSet.tests.filter((testCase) => targetIds.includes(testCase.id));

if (selected.length !== targetIds.length) {
  throw new Error("One or more required M3 regression inputs are missing.");
}

function tokens(value) {
  return (String(value ?? "").match(/[a-z0-9]+(?:[.+#][a-z0-9+#]+)*/gi) ?? [])
    .map((token) => token.toLowerCase());
}

function normalize(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ \t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const forbiddenByCase = {
  "M3-02": /\b(?:python|pytorch|tensorflow|scikit-learn|sql|pandas|numpy)\b/i,
  "M3-05": /\b(?:architected|deployed|kubernetes|terraform|aws infrastructure|linux networking|microservices)\b/i,
  "M3-08": /\b(?:go monitoring|monitoring dashboard|distributed cdn|uptime|highly available)\b/i,
  "M3-10": /\b(?:debugged|optimized|unit tests?|technical documentation|sql)\b/i,
};

const outcomes = [];

for (const testCase of selected) {
  const form = new FormData();
  form.set("resumeText", testCase.resumeText);
  form.set("jd", testCase.jobDescription);

  const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? "";
  const response = await fetch(baseUrl + "/api/analyze?nocache=1", {
    method: "POST",
    headers: bypassSecret ? { "x-vercel-protection-bypass": bypassSecret } : {},
    body: form,
    signal: AbortSignal.timeout(180_000),
  });

  const contentType = response.headers.get("content-type") ?? "unknown";
  const bodyText = await response.text();
  if (!response.ok) {
    throw new Error(testCase.id + " live API returned HTTP " + response.status + ": " + bodyText.slice(0, 800));
  }

  let result;
  try {
    result = JSON.parse(bodyText);
  } catch {
    const title = bodyText.match(new RegExp("<title[^>]*>(.*?)</title>", "i"))?.[1]?.replace(/&amp;/g, "&") ?? "no HTML title";
    throw new Error(
      testCase.id + " returned a non-JSON response (HTTP " + response.status +
      ", content-type " + contentType + ", title " + title + "). " +
      "When Vercel Preview Protection is enabled, configure the VERCEL_AUTOMATION_BYPASS_SECRET Actions secret. " +
      bodyText.slice(0, 300)
    );
  }

  const improvements = Array.isArray(result.bulletPointImprovements)
    ? result.bulletPointImprovements
    : [];
  const resumeText = normalize(testCase.resumeText);

  for (const bullet of improvements) {
    const original = String(bullet.originalBullet ?? "");
    const improved = String(bullet.improvedBullet ?? "");
    if (!original || !improved) {
      throw new Error(testCase.id + " returned an empty original/improved bullet.");
    }

    const originalTokens = tokens(original);
    const improvedTokens = tokens(improved);
    if (
      originalTokens.length !== improvedTokens.length ||
      originalTokens.some((token, index) => token !== improvedTokens[index])
    ) {
      throw new Error(testCase.id + " returned changed factual wording in a P4 bullet.");
    }

    if (/\[[^\]]+\]|\b(?:xx+|tbd|to be confirmed)\b/i.test(improved)) {
      throw new Error(testCase.id + " returned an unsupported placeholder in a P4 bullet.");
    }

    if (!resumeText.includes(normalize(original))) {
      throw new Error(testCase.id + " returned a source bullet not found in the original resume text.");
    }

    if (forbiddenByCase[testCase.id]?.test(improved)) {
      throw new Error(testCase.id + " returned a forbidden technology/achievement phrase in a P4 bullet.");
    }
  }

  if (testCase.id === "M3-05") {
    if (result.meta?.p4SkippedNoEvidence !== true || improvements.length !== 0) {
      throw new Error("M3-05 did not skip P4 despite having no documented project or employment evidence.");
    }
  }

  outcomes.push({
    test_id: testCase.id,
    http_status: response.status,
    bullet_count: improvements.length,
    p4_rejected_count: result.meta?.p4RejectedCount ?? null,
    p4_skipped_no_evidence: result.meta?.p4SkippedNoEvidence ?? false,
  });

  await new Promise((resolve) => setTimeout(resolve, 2000));
}

console.log(JSON.stringify({
  preview: baseUrl,
  passed: outcomes.length,
  outcomes,
}, null, 2));
