import { Request, Response } from "express";
import { FilterQuery } from "mongoose";
import { Log, LogDocument } from "../models/Log";
import { validateRecord } from "../utils/validators";
import { RawLogRecord, LogDoc } from "../types";

const MAX_BULK_SIZE = 10000;
const INSERT_BATCH_SIZE = 1000;
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 200;

const FILTERABLE_FIELDS = [
  "actor",
  "role",
  "action",
  "resource",
  "resourceType",
  "ipAddress",
  "region",
  "severity",
  "status",
] as const;

type FilterableField = (typeof FILTERABLE_FIELDS)[number];

const SORTABLE_FIELDS: readonly string[] = [...FILTERABLE_FIELDS, "timestamp"];


interface BulkUploadBody {
  logs?: unknown;
}


//  POST - /api/logs/bulk

export async function bulkUpload(req: Request<{}, {}, BulkUploadBody>, res: Response): Promise<Response> {
  
  const { logs } = req.body;

  if (!Array.isArray(logs)) {
    return res.status(400).json({ error: "Request body must be { logs: Log[] }" });
  }

  if (logs.length === 0) {
    return res.status(400).json({ error: "logs array is empty" });
  }

  if (logs.length > MAX_BULK_SIZE) {
    return res.status(400).json({ error: `logs array exceeds max size of ${MAX_BULK_SIZE}` });
  }

  const validDocs: LogDoc[] = [];
  const errors: string[] = [];

  (logs as RawLogRecord[]).forEach((record, index) => {

    const result = validateRecord(record, index);

    if (result.valid) {
      validDocs.push(result.doc);
    } else {
      errors.push(result.error);
    }
  });

  
  if (errors.length > 0) {
    return res.status(422).json({
      error: "Some records failed validation",
      invalidCount: errors.length,
      sampleErrors: errors.slice(0, 20),
    });
  }

  let insertedCount = 0;

  try {
    for (let i = 0; i < validDocs.length; i += INSERT_BATCH_SIZE) {
      const batch = validDocs.slice(i, i + INSERT_BATCH_SIZE);
      const result = await Log.insertMany(batch, { ordered: false });
      insertedCount += result.length;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return res.status(500).json({
      error: "Bulk insert failed partway through",
      insertedCount,
      details: message,
    });
  }
  return res.status(201).json({ insertedCount });
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

 
function buildFilter(query: Request["query"]): FilterQuery<LogDocument> {

  const filter: FilterQuery<LogDocument> = {};

  for (const field of FILTERABLE_FIELDS) {

    const value = query[field];

    if (typeof value === "string" && value) {
      if (field === "severity" || field === "status" || field === "region" || field === "role" || field === "resourceType") {
        (filter as Record<string, unknown>)[field] = value;
      } else {
        (filter as Record<string, unknown>)[field] = { $regex: escapeRegex(value), $options: "i" };
      }
    }
  }

  const dateFrom = query.dateFrom;
  const dateTo = query.dateTo;

  if (typeof dateFrom === "string" || typeof dateTo === "string") {

    const range: { $gte?: Date; $lte?: Date } = {};

    if (typeof dateFrom === "string") range.$gte = new Date(dateFrom);
    if (typeof dateTo === "string") range.$lte = new Date(dateTo);
    filter.timestamp = range;
  }

  const search = query.search;

  if (typeof search === "string" && search) {
    (filter as Record<string, unknown>).$text = { $search: search };
  }
  return filter;
}


// GET - /api/logs

export async function getLogs(req: Request, res: Response): Promise<Response> {

  const page = Math.max(parseInt(String(req.query.page ?? "1"), 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? DEFAULT_PAGE_SIZE), 10) || DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  const skip = (page - 1) * limit;

  let sortBy = typeof req.query.sortBy === "string" ? req.query.sortBy : "timestamp";

  if (!SORTABLE_FIELDS.includes(sortBy)) sortBy = "timestamp";

  const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;
  const filter = buildFilter(req.query);

  try {
    const [data, total] = await Promise.all([
      Log.find(filter)
        .sort({ [sortBy]: sortOrder, _id: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      Log.countDocuments(filter),
    ]);
    return res.json({
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return res.status(500).json({ error: "Failed to fetch logs", details: message });
  }
}


// GET - /api/logs/facets
 
export async function getFacets(req: Request, res: Response): Promise<Response> {

  try {
    const [severity, status, region, role, resourceType] = await Promise.all([
      Log.distinct("severity"),
      Log.distinct("status"),
      Log.distinct("region"),
      Log.distinct("role"),
      Log.distinct("resourceType"),
    ]);
    return res.json({ severity, status, region, role, resourceType });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return res.status(500).json({ error: "Failed to fetch facets", details: message });
  }
}


// GET - /api/logs/stats

 export async function getStats(req: Request, res: Response): Promise<Response> {

  try {
    const [total, unresolved, critical] = await Promise.all([
      Log.countDocuments({}),
      Log.countDocuments({ status: "Unresolved" }),
      Log.countDocuments({ severity: "CRITICAL" }),
    ]);
    return res.json({ total, unresolved, critical });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return res.status(500).json({ error: "Failed to fetch stats", details: message });
  }
}
