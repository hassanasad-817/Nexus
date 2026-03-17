import { Router, Request, Response } from "express";
import { z } from "zod";
import * as authService from "./auth.service.js";
import { validate } from "../middleware/validate.js";
import type { ApiResponse } from "@nexus/shared-types";

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  timezone: z.string().min(1),
  locale: z.string().min(1),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const logoutSchema = z.object({
  refreshToken: z.string().min(1),
});

function sendData<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ data } satisfies ApiResponse<T>);
}

function sendError(res: Response, error: string, code?: string, fields?: Record<string, string>, status = 400): void {
  res.status(status).json({ error, ...(code && { code }), ...(fields && { fields }) });
}

router.post("/auth/register", validate(registerSchema), async (req: Request, res: Response) => {
  const { email, password, name, timezone, locale } = req.body as z.infer<typeof registerSchema>;
  try {
    const result = await authService.register({ email, password, name, timezone, locale });
    return sendData(res, result, 201);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Registration failed";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return sendError(res, "Email already registered", "EMAIL_TAKEN", undefined, 409);
    }
    return sendError(res, msg, "REGISTRATION_FAILED", undefined, 500);
  }
});

router.post("/auth/login", validate(loginSchema), async (req: Request, res: Response) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>;
  const result = await authService.login(email, password);
  if (!result) {
    return sendError(res, "Invalid email or password", "INVALID_CREDENTIALS", undefined, 401);
  }
  return sendData(res, result);
});

router.post("/auth/refresh", validate(refreshSchema), async (req: Request, res: Response) => {
  const { refreshToken } = req.body as z.infer<typeof refreshSchema>;
  const result = await authService.refresh(refreshToken);
  if (!result) {
    return sendError(res, "Invalid or expired refresh token", "INVALID_REFRESH", undefined, 401);
  }
  return sendData(res, result);
});

router.post("/auth/logout", validate(logoutSchema), async (req: Request, res: Response) => {
  const { refreshToken } = req.body as z.infer<typeof logoutSchema>;
  await authService.logout(refreshToken);
  return sendData(res, { success: true });
});

export const authRouter = router;
