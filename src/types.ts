export const SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const STATUSES = ["Unresolved", "Investigating", "Resolved", "Ignored"] as const;

export type Severity = (typeof SEVERITIES)[number];
export type Status = (typeof STATUSES)[number];

export interface LogDoc {
  actor: string;
  role: string;
  action: string;
  resource: string;
  resourceType: string;
  ipAddress: string;
  region: string;
  severity: Severity;
  status: Status;
  timestamp: Date;
}

export type RawLogRecord = Record<string, unknown>;
