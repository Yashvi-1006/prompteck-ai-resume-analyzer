const GRAMMAR_CONNECTORS = new Set([
  "a", "an", "the", "and", "or", "but", "of", "to", "for", "with", "in",
  "on", "at", "by", "from", "as", "into", "using", "via", "that", "which",
  "who", "whose", "while", "through", "across", "within", "over", "under",
  "after", "before", "between", "during", "per", "each", "both", "all",
  "this", "these", "those", "it", "its", "they", "their", "them", "was",
  "were", "is", "are", "be", "been", "being", "has", "have", "had", "do",
  "does", "did", "can", "could", "may", "might", "will", "would", "should",
  "than", "then", "also", "such", "one", "two", "three", "four",
]);

function normalizeSourceBullet(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/^\s*[-*•]\s*/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function factTokens(value) {
  return (String(value ?? "").match(/[a-z0-9]+(?:[.+#][a-z0-9+#]+)*/gi) ?? [])
    .map((token) => token.toLowerCase())
    .filter((token) => !GRAMMAR_CONNECTORS.has(token));
}

function preservesSourceFactsInOrder(sourceBullet, proposedBullet) {
  const sourceFacts = factTokens(sourceBullet);
  const proposedFacts = factTokens(proposedBullet);
  let sourceIndex = 0;

  for (const token of proposedFacts) {
    while (sourceIndex < sourceFacts.length && sourceFacts[sourceIndex] !== token) {
      sourceIndex += 1;
    }
    if (sourceIndex >= sourceFacts.length) return false;
    sourceIndex += 1;
  }

  return true;
}

function hasPlaceholder(value) {
  return /\[[^\]]+\]|\b(?:xx+|tbd|to be confirmed)\b/i.test(String(value ?? ""));
}

function hasNewNumericClaim(sourceBullet, proposedBullet) {
  const pattern = /\b\d+(?:[.,]\d+)?\s?(?:%|ms|seconds?|minutes?|hours?|days?|weeks?|months?|years?|users?|records?|requests?|nodes?|gbps|gb|mb)\b|\b\d+(?:[.,]\d+)?\b/gi;
  const sourceNumbers = (String(sourceBullet).match(pattern) ?? []).map((item) => item.toLowerCase());
  const proposedNumbers = (String(proposedBullet).match(pattern) ?? []).map((item) => item.toLowerCase());

  let cursor = 0;
  for (const number of proposedNumbers) {
    const foundAt = sourceNumbers.indexOf(number, cursor);
    if (foundAt < 0) return true;
    cursor = foundAt + 1;
  }
  return false;
}

/**
 * Conservative, fail-closed P4 guard.
 * The only source of a bullet is an exact bullet/description extracted by P1
 * from the raw resume's structured project or experience sections. The rewrite
 * may remove words or add harmless grammatical connectors, but all factual
 * tokens must remain in the same order. This deliberately rejects synonym
 * substitution: wording polish is never worth an unverified achievement.
 */
export function sanitizeBulletImprovements(improvements, sourceBullets, allowedRequirements = []) {
  const proposals = Array.isArray(improvements) ? improvements : [];
  const sources = Array.isArray(sourceBullets)
    ? sourceBullets.filter((value) => typeof value === "string" && value.trim().length > 0)
    : [];

  if (sources.length === 0) {
    return { improvements: [], rejectedCount: proposals.length, skippedNoEvidence: true };
  }

  const sourceByKey = new Map();
  for (const source of sources) {
    const key = normalizeSourceBullet(source);
    if (key && !sourceByKey.has(key)) sourceByKey.set(key, source.trim().replace(/^\s*[-*•]\s*/, ""));
  }

  const requirementKeys = new Map(
    (Array.isArray(allowedRequirements) ? allowedRequirements : [])
      .filter((value) => typeof value === "string" && value.trim())
      .map((value) => [normalizeSourceBullet(value), value.trim()]),
  );

  const output = [];
  let rejectedCount = 0;
  const seenSources = new Set();

  for (const proposal of proposals) {
    const sourceKey = normalizeSourceBullet(proposal?.originalBullet);
    const sourceBullet = sourceByKey.get(sourceKey);
    if (!sourceBullet || seenSources.has(sourceKey)) {
      rejectedCount += 1;
      continue;
    }
    seenSources.add(sourceKey);

    const proposedBullet = typeof proposal?.improvedBullet === "string"
      ? proposal.improvedBullet.trim()
      : "";
    const blocked =
      !proposedBullet ||
      hasPlaceholder(proposedBullet) ||
      hasNewNumericClaim(sourceBullet, proposedBullet) ||
      !preservesSourceFactsInOrder(sourceBullet, proposedBullet);

    const requirementKey = normalizeSourceBullet(proposal?.relevantRequirement);
    const relevantRequirement = requirementKeys.get(requirementKey) ?? "No exact target requirement cited.";

    if (blocked) {
      rejectedCount += 1;
      output.push({
        ...proposal,
        originalBullet: sourceBullet,
        improvedBullet: sourceBullet,
        relevantRequirement,
        explanation:
          "The rewrite was blocked because it added, changed, or reordered factual details that could not be verified from this exact resume bullet. The original wording is retained.",
        frameworkApplied: "Evidence-preserving fallback (rewrite blocked)",
      });
      continue;
    }

    output.push({
      ...proposal,
      originalBullet: sourceBullet,
      improvedBullet: proposedBullet,
      relevantRequirement,
      explanation:
        "This edit only removes or reformats wording while preserving the source facts in their original order. Verify the wording before copying it into your resume.",
      frameworkApplied: "Evidence-preserving rewrite",
    });
  }

  return { improvements: output, rejectedCount, skippedNoEvidence: false };
}
