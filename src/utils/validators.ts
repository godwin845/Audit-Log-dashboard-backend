import { SEVERITIES, STATUSES, LogDoc, RawLogRecord } from "../types";

const REQUIRED_FIELDS = [
  "actor",
  "role",
  "action",
  "resource",
  "resourceType",
  "ipAddress",
  "region",
  "severity",
  "status",
  "timestamp",
] as const;

const IP_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/;

export type ValidationResult = { valid: true; doc: LogDoc } | { valid: false; error: string };


export function validateRecord(record: RawLogRecord, index: number): ValidationResult {

  if (!record || typeof record !== "object") {
    return { valid: false, error: `Record at index ${index} is not an object` };
  }

  for (const field of REQUIRED_FIELDS) {
    const value = record[field];
    if (value === undefined || value === null || value === "") {
      return { valid: false, error: `Record at index ${index} is missing "${field}"` };
    }
  }

  const severity = record.severity as string;

  if (!SEVERITIES.includes(severity as (typeof SEVERITIES)[number])) {
    return {
      valid: false,
      error: `Record at index ${index} has invalid severity "${severity}" (expected one of ${SEVERITIES.join(", ")})`,
    };
  }

  const status = record.status as string;

  if (!STATUSES.includes(status as (typeof STATUSES)[number])) {
    return {
      valid: false,
      error: `Record at index ${index} has invalid status "${status}" (expected one of ${STATUSES.join(", ")})`,
    };
  }

  const ipAddress = String(record.ipAddress);

  if (!IP_REGEX.test(ipAddress)) {
    return { valid: false, error: `Record at index ${index} has invalid ipAddress "${ipAddress}"` };
  }

  const ts = new Date(record.timestamp as string);

  if (Number.isNaN(ts.getTime())) {
    return { valid: false, error: `Record at index ${index} has invalid timestamp "${record.timestamp}"` };
  }
  return {
    valid: true, 
    doc: {
      actor: String(record.actor),
      role: String(record.role),
      action: String(record.action),
      resource: String(record.resource),
      resourceType: String(record.resourceType),
      ipAddress,
      region: String(record.region),
      severity: severity as (typeof SEVERITIES)[number],
      status: status as (typeof STATUSES)[number],
      timestamp: ts,
    },
  };
}

export { REQUIRED_FIELDS };
