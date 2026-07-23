import mongoose, { Schema, Document, Model } from "mongoose";
import { SEVERITIES, STATUSES, LogDoc } from "../types";

export interface LogDocument extends LogDoc, Document {}

const LogSchema = new Schema<LogDocument>(
  {
    actor: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    resource: { type: String, required: true, trim: true },
    resourceType: { type: String, required: true, trim: true },
    ipAddress: { type: String, required: true, trim: true },
    region: { type: String, required: true, trim: true },
    severity: { type: String, required: true, enum: SEVERITIES },
    status: { type: String, required: true, enum: STATUSES },
    timestamp: { type: Date, required: true },
  },
  {
    timestamps: { createdAt: "ingestedAt", updatedAt: false },
    versionKey: false,
  }
);


LogSchema.index({ timestamp: -1 });
LogSchema.index({ severity: 1 });
LogSchema.index({ status: 1 });
LogSchema.index({ region: 1 });
LogSchema.index({ role: 1 });
LogSchema.index({ resourceType: 1 });
LogSchema.index({ actor: 1 });


LogSchema.index({ severity: 1, status: 1, timestamp: -1 });

LogSchema.index(
  { actor: "text", action: "text", resource: "text", ipAddress: "text" },
  { name: "LogTextSearch", weights: { actor: 3, action: 2, resource: 2, ipAddress: 1 } }
);

export const Log: Model<LogDocument> = mongoose.model<LogDocument>("Log", LogSchema);
