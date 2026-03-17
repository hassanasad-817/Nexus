import { Request, Response, NextFunction } from "express";
import { ZodSchema, ZodError } from "zod";

export function validate<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (result.success) {
      req.body = result.data;
      next();
      return;
    }
    const err = result.error as ZodError;
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      const path = issue.path.join(".");
      if (!fields[path]) fields[path] = issue.message;
    }
    res.status(400).json({
      error: "Validation failed",
      code: "VALIDATION_ERROR",
      fields,
    });
  };
}
