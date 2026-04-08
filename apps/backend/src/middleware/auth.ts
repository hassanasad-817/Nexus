import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { pg } from "../config/db.js";
import type { SubscriptionTier, ActiveDomain } from "@/types";
import { getEnv } from "../config/env.js";

const JWT_SECRET = getEnv().JWT_SECRET;

export interface UserProfile {
  id: string;
  name: string;
  active_domain: ActiveDomain;
  subscription_tier: SubscriptionTier;
}

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      userProfile?: UserProfile;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing or invalid Authorization header", code: "UNAUTHORIZED" });
    return;
  }
  const token = auth.slice(7);
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: "Token expired", code: "TOKEN_EXPIRED" });
      return;
    }
    res.status(401).json({ error: "Invalid token", code: "UNAUTHORIZED" });
    return;
  }
  if (payload.type !== "access" || !payload.sub) {
    res.status(401).json({ error: "Invalid token", code: "UNAUTHORIZED" });
    return;
  }
  req.userId = payload.sub;
  const client = await pg.connect();
  try {
    const result = await client.query(
      `SELECT id, name, active_domain, subscription_tier FROM users WHERE id = $1`,
      [payload.sub]
    );
    const row = result.rows[0];
    if (!row) {
      res.status(401).json({ error: "User not found", code: "UNAUTHORIZED" });
      return;
    }
    req.userProfile = {
      id: row.id,
      name: row.name,
      active_domain: row.active_domain,
      subscription_tier: row.subscription_tier,
    };
    next();
  } finally {
    client.release();
  }
}
