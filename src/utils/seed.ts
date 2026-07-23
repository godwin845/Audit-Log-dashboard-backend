import fs from "fs";
import path from "path";
import { Severity, Status } from "../types";

const ACTIONS = ["DELETE_USER", "CREATE_USER", "UPDATE_ROLE", "LOGIN", "LOGIN_FAILED", "EXPORT_DATA", "DELETE_RESOURCE", "UPDATE_SETTINGS"];
const RESOURCE_TYPES = ["USER", "ROLE", "SETTINGS", "REPORT", "SESSION", "API_KEY"];
const ROLES = ["admin", "viewer", "editor", "auditor"];
const SEVERITIES: Severity[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const STATUSES: Status[] = ["Unresolved", "Investigating", "Resolved", "Ignored"];
const REGIONS = ["ap-south-1", "us-east-1", "eu-west-1", "ap-southeast-2", "us-west-2"];
const NAMES = ["priya.nair", "arjun.mehta", "lea.fischer", "wei.zhang", "carlos.diaz", "fatima.said", "john.doe"];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomIp(): string {
  return `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
}

function randomTimestamp(): string {
  const start = new Date("2025-01-01").getTime();
  const end = new Date("2025-07-01").getTime();
  return new Date(start + Math.random() * (end - start)).toISOString();
}

interface GeneratedLog {
  actor: string;
  role: string;
  action: string;
  resource: string;
  resourceType: string;
  ipAddress: string;
  region: string;
  severity: Severity;
  status: Status;
  timestamp: string;
}

function generate(count: number): GeneratedLog[] {

  const logs: GeneratedLog[] = [];

  for (let i = 0; i < count; i++) {
    logs.push({
      actor: `${pick(NAMES)}@company.com`,
      role: pick(ROLES),
      action: pick(ACTIONS),
      resource: `/api/users/${Math.floor(Math.random() * 1000)}`,
      resourceType: pick(RESOURCE_TYPES),
      ipAddress: randomIp(),
      region: pick(REGIONS),
      severity: pick(SEVERITIES),
      status: pick(STATUSES),
      timestamp: randomTimestamp(),
    });
  }
  return logs;
}

const count = parseInt(process.argv[2], 10) || 10000;
const logs = generate(count);

const outPath = path.join(__dirname, "../../sample-logs.json");
fs.writeFileSync(outPath, JSON.stringify({ logs }, null, 2));
console.log(`Wrote ${count} logs to ${outPath}`);
