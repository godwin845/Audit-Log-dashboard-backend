import { NextFunction, Request, Response } from "express";

interface HttpError extends Error {
  status?: number;
  type?: string;
}


export function errorHandler(err: HttpError, req: Request, res: Response, next: NextFunction): Response {
  
  console.error("[error]", err.message);

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Malformed JSON body" });
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Payload too large" });
  }
  return res.status(err.status || 500).json({ error: err.message || "Internal server error" });
}
