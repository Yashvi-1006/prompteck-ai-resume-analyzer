export function isEligibleP4SourceBullet(value: string): boolean;

export interface P4SanitizedResult<T = Record<string, unknown>> {
  improvements: T[];
  rejectedCount: number;
  skippedNoEvidence: boolean;
}

export function sanitizeBulletImprovements<T = Record<string, unknown>>(
  improvements: T[],
  sourceBullets: string[],
  allowedRequirements?: string[],
): P4SanitizedResult<T>;
