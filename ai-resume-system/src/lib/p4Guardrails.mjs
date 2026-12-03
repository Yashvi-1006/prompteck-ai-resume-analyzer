const TECHNOLOGY_TERMS = [
  "JavaScript", "TypeScript", "Next.js", "Node.js", "React", "Python", "Java",
  "SQL", "PostgreSQL", "MySQL", "SQLite", "MongoDB", "AWS", "Azure", "GCP",
  "Google Cloud", "Docker", "Kubernetes", "Terraform", "PyTorch", "TensorFlow",
  "scikit-learn", "Pandas", "NumPy", "Redis", "FastAPI", "Django", "Flask",
  "HTML", "CSS", "Tailwind", "Git", "GitHub", "GraphQL", "REST API", "RESTful",
  "Firebase", "Supabase", "Vercel", "Netlify", "Jest", "Cypress", "Playwright",
  "Prisma", "Express", "Nginx", "Prometheus", "Grafana", "CDN", "Linux",
  "Machine Learning", "Deep Learning",
];

const CLAIM_FAMILIES = [
  {
    label: "deployment or release",
    output: /\b(deploy(?:ed|s|ing)?|host(?:ed|s|ing)?|publish(?:ed|es|ing)?|launch(?:ed|es|ing)?)\b/i,
    evidence: /\b(deploy(?:ed|s|ing)?|host(?:ed|s|ing)?|publish(?:ed|es|ing)?|launch(?:ed|es|ing)?)\b/i,
  },
  {
    label: "performance or quantified impact",
    output: /\b(optimi[sz](?:e|ed|es|ing|ation)|improv(?:e|ed|es|ing)|reduc(?:e|ed|es|ing)|increas(?:e|ed|es|ing)|boost(?:ed|s|ing)?|accelerat(?:e|ed|es|ing)|scal(?:e|ed|es|ing)|streamlin(?:e|ed|es|ing))\b/i,
    evidence: /\b(performance|latency|throughput|response time|load time|benchmark|efficiency|optimi[sz]|improv|reduc|increas|boost|accelerat|scal|streamlin)\b/i,
  },
  {
    label: "leadership or management",
    output: /\b(lead|led|manag(?:e|ed|es|ing)|mentor(?:ed|s|ing)?|supervis(?:e|ed|es|ing)|coordinat(?:e|ed|es|ing))\b/i,
    evidence: /\b(lead|led|manag|mentor|supervis|coordinat)\b/i,
  },
  {
    label: "testing or validation",
    output: /\b(test(?:ed|s|ing)?|validat(?:e|ed|es|ing)|verif(?:y|ied|ies|ying)|debug(?:ged|s|ging)?)\b/i,
    evidence: /\b(test|validat|verif|debug|quality assurance|qa)\b/i,
  },
  {
    label: "security or authentication",
    output: /\b(secur(?:e|ed|es|ing)|encrypt(?:ed|s|ing)?|authenticat(?:e|ed|es|ing)|authoriz(?:e|ed|es|ing))\b/i,
    evidence: /\b(secur|encrypt|authenticat|authoriz|access control)\b/i,
  },
  {
    label: "automation",
    output: /\b(automat(?:e|ed|es|ing|ion))\b/i,
    evidence: /\b(automat(?:e|ed|es|ing|ion))\b/i,
  },
  {
    label: "integration",
    output: /\b(integrat(?:e|ed|es|ing)|connect(?:ed|s|ing)?)\b/i,
    evidence: /\b(integrat|connect|api)\b/i,
  },
  {
    label: "architecture or system design",
    output: /\b(architect(?:ed|s|ing|ure)?|design(?:ed|s|ing)?)\b/i,
    evidence: /\b(architect|design|system structure|architecture)\b/i,
  },
  {
    label: "creation or implementation",
    output: /\b(engineer(?:ed|s|ing)?|build|built|creat(?:e|ed|es|ing)|develop(?:ed|s|ing)?|implement(?:ed|s|ing)?|construct(?:ed|s|ing)?|authored|wrote|coded)\b/i,
    evidence: /\b(engineer|build|built|creat|develop|implement|construct|author|wrote|code)\b/i,
  },
];

const QUALITY_CLAIMS = [
  { label: "scalability", output: /\b(scalable|highly scalable|large-scale)\b/i, evidence: /\b(scalab|scale|concurrent users|throughput)\b/i },
  { label: "production readiness", output: /\b(production-grade|production environment|enterprise-grade)\b/i, evidence: /\b(production|enterprise|live deployment)\b/i },
  { label: "high availability", output: /\b(highly available|high availability|zero downtime|99\.\d+% uptime)\b/i, evidence: /\b(high availability|uptime|availability|zero downtime)\b/i },
  { label: "security assurance", output: /\b(secure|secured|hardened|compliant)\b/i, evidence: /\b(secur|harden|compli|encryption|authentication)\b/i },
];

function normalizeText(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9+#.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsPhrase(haystack, phrase) {
  const normalizedHaystack = " " + normalizeText(haystack) + " ";
  const normalizedPhrase = normalizeText(phrase);
  return normalizedPhrase.length > 0 && normalizedHaystack.includes(" " + normalizedPhrase + " ");
}

function getUnsupportedTechnologies(improved, evidence) {
  return TECHNOLOGY_TERMS.filter(
    (term) => containsPhrase(improved, term) && !containsPhrase(evidence, term),
  );
}

function getUnsupportedNumbers(improved, evidence) {
  const numberPattern = /\b\d+(?:[.,]\d+)?\s?(?:%|ms|seconds?|minutes?|hours?|users?|records?|requests?|nodes?|gbps|gb|mb)\b|\b\d+(?:[.,]\d+)?\b/gi;
  const numbers = improved.match(numberPattern) ?? [];
  const evidenceNumbers = new Set((evidence.match(numberPattern) ?? []).map((value) => value.toLowerCase()));
  return [...new Set(numbers)].filter((number) => !evidenceNumbers.has(number.toLowerCase()));
}

function getUnsupportedNamedEntities(improved, evidence) {
  const candidates = [];
  const pattern = /\b(?:at|for|from|via|within|across|using)\s+((?:[A-Z][A-Za-z0-9&.'-]*)(?:\s+[A-Z][A-Za-z0-9&.'-]*){0,3})/g;
  let match;
  while ((match = pattern.exec(improved)) !== null) {
    const phrase = match[1].trim();
    if (phrase && !containsPhrase(evidence, phrase)) candidates.push(phrase);
  }

  const titlePrefix = improved.match(/^([A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*){0,2}):/);
  if (titlePrefix && !containsPhrase(evidence, titlePrefix[1])) candidates.push(titlePrefix[1]);

  return [...new Set(candidates)];
}

function findUnsupportedClaims(improvedBullet, evidenceText) {
  const issues = [];
  const unsupportedTechnologies = getUnsupportedTechnologies(improvedBullet, evidenceText);
  if (unsupportedTechnologies.length) {
    issues.push("unsupported technologies/tools: " + unsupportedTechnologies.join(", "));
  }

  const placeholders = improvedBullet.match(/\[[^\]]+\]/g) ?? [];
  if (placeholders.length) {
    issues.push("unverified metric or fact placeholders inside the proposed achievement");
  }

  const unsupportedNumbers = getUnsupportedNumbers(improvedBullet, evidenceText);
  if (unsupportedNumbers.length) {
    issues.push("unsupported numeric values: " + unsupportedNumbers.join(", "));
  }

  const unsupportedEntities = getUnsupportedNamedEntities(improvedBullet, evidenceText);
  if (unsupportedEntities.length) {
    issues.push("unsupported named entities: " + unsupportedEntities.join(", "));
  }

  for (const family of CLAIM_FAMILIES) {
    if (family.output.test(improvedBullet) && !family.evidence.test(evidenceText)) {
      issues.push("unsupported " + family.label + " claim");
    }
  }

  for (const claim of QUALITY_CLAIMS) {
    if (claim.output.test(improvedBullet) && !claim.evidence.test(evidenceText)) {
      issues.push("unsupported " + claim.label + " claim");
    }
  }

  return [...new Set(issues)];
}

/**
 * Fail-closed guard for LLM-generated resume bullet suggestions.
 * A rewrite must map to an actual source bullet. New technologies, metrics,
 * named entities and concrete achievement claims must be grounded in the
 * same project/experience evidence block. Rejected rewrites fall back to the
 * exact source bullet. This lexical guard is conservative but is not a formal
 * proof of semantic entailment; review generated outputs as well.
 */
export function sanitizeBulletImprovements(improvements, sourceContexts) {
  const sources = Array.isArray(sourceContexts) ? sourceContexts : [];
  const proposals = Array.isArray(improvements) ? improvements : [];
  const normalizedSources = sources
    .filter((source) => source && typeof source.bullet === "string" && source.bullet.trim())
    .map((source) => ({
      bullet: source.bullet.trim(),
      normalizedBullet: normalizeText(source.bullet),
      evidence: String(source.evidence ?? source.bullet),
    }));

  if (normalizedSources.length === 0) {
    return { improvements: [], rejectedCount: proposals.length, skippedNoEvidence: true };
  }

  const accepted = [];
  let rejectedCount = 0;

  for (const proposal of proposals) {
    const original = typeof proposal?.originalBullet === "string" ? proposal.originalBullet.trim() : "";
    const source = normalizedSources.find((item) => item.normalizedBullet === normalizeText(original));
    if (!source) {
      rejectedCount += 1;
      continue;
    }

    const improved = typeof proposal?.improvedBullet === "string" ? proposal.improvedBullet.trim() : "";
    const issues = improved ? findUnsupportedClaims(improved, source.evidence) : ["empty proposed rewrite"];

    if (issues.length > 0) {
      rejectedCount += 1;
      accepted.push({
        ...proposal,
        originalBullet: source.bullet,
        improvedBullet: source.bullet,
        explanation:
          "The generated rewrite was blocked because it introduced details not supported by the resume evidence (" +
          issues.join("; ") +
          "). The original wording is retained. Add tools, achievements or measurements only after verifying them.",
        frameworkApplied: "Evidence-preserving fallback (unsupported claims blocked)",
      });
      continue;
    }

    accepted.push({
      ...proposal,
      originalBullet: source.bullet,
      improvedBullet: improved,
      explanation: [
        String(proposal.explanation ?? "").trim(),
        "The rewrite passed the evidence guard: new tools, metrics and claims were checked against the source project/experience text.",
      ].filter(Boolean).join(" "),
      frameworkApplied: "Evidence-preserving rewrite",
    });
  }

  return { improvements: accepted, rejectedCount, skippedNoEvidence: false };
}
