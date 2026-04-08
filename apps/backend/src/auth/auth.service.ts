import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { pg, redis } from "../config/db.js";
import { getEnv } from "../config/env.js";
import type { SubscriptionTier, ActiveDomain } from "@/types";

const BCRYPT_COST = 12;
const JWT_SECRET = getEnv().JWT_SECRET;

// Explicit validation: JWT_SECRET must never be undefined or empty
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error(
    "FATAL: JWT_SECRET is missing or too short (must be ≥32 characters). " +
    "Set JWT_SECRET environment variable before starting the server.",
  );
}

const JWT_EXPIRY = process.env.JWT_EXPIRY ?? "15m";
const JWT_REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRY ?? "30d";
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const SESSION_PREFIX = "session:";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  timezone: string;
  locale: string;
  subscription_tier: SubscriptionTier;
  active_domain: ActiveDomain;
  created_at: string;
  updated_at: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
  timezone: string;
  locale: string;
}

async function userById(id: string): Promise<AuthUser | null> {
  const res = await pg.query(
    `SELECT id, email, name, timezone, locale, subscription_tier, active_domain, created_at, updated_at
     FROM users WHERE id = $1`,
    [id]
  );
  const row = res.rows[0];
  if (!row) return null;
  return row as AuthUser;
}

function signAccessToken(userId: string): string {
  return jwt.sign(
    { sub: userId, type: "access" },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY } as SignOptions,
  );
}

function signRefreshToken(userId: string): string {
  return jwt.sign(
    { sub: userId, type: "refresh" },
    JWT_SECRET,
    { expiresIn: JWT_REFRESH_EXPIRY } as SignOptions,
  );
}

async function saveRefreshSession(refreshToken: string, userId: string): Promise<void> {
  const key = `${SESSION_PREFIX}${refreshToken}`;
  await redis.set(key, userId, "EX", REFRESH_TTL_SECONDS);
}

export async function register(input: RegisterInput): Promise<AuthTokens> {
  const password_hash = await bcrypt.hash(input.password, BCRYPT_COST);
  const res = await pg.query(
    `INSERT INTO users (email, password_hash, name, timezone, locale)
     VALUES (LOWER($1), $2, $3, $4, $5)
     RETURNING id, email, name, timezone, locale, subscription_tier, active_domain, created_at, updated_at`,
    [input.email, password_hash, input.name, input.timezone, input.locale]
  );
  const row = res.rows[0] as AuthUser;
  const accessToken = signAccessToken(row.id);
  const refreshToken = signRefreshToken(row.id);
  await saveRefreshSession(refreshToken, row.id);
  return { accessToken, refreshToken, user: row };
}

export async function login(email: string, password: string): Promise<AuthTokens | null> {
  const res = await pg.query(
    `SELECT id, email, password_hash, name, timezone, locale, subscription_tier, active_domain, created_at, updated_at
     FROM users WHERE email = LOWER($1)`,
    [email]
  );
  const row = res.rows[0];
  if (!row) return null;
  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) return null;
  const user: AuthUser = {
    id: row.id,
    email: row.email,
    name: row.name,
    timezone: row.timezone,
    locale: row.locale,
    subscription_tier: row.subscription_tier,
    active_domain: row.active_domain,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
  const accessToken = signAccessToken(user.id);
  const refreshToken = signRefreshToken(user.id);
  await saveRefreshSession(refreshToken, user.id);
  return { accessToken, refreshToken, user };
}

export async function refresh(refreshToken: string): Promise<AuthTokens | null> {
  const key = `${SESSION_PREFIX}${refreshToken}`;
  const userId = await redis.get(key);
  if (!userId) return null;
  const payload = jwt.verify(refreshToken, JWT_SECRET) as { sub?: string; type?: string };
  if (payload.type !== "refresh" || payload.sub !== userId) return null;
  const user = await userById(userId);
  if (!user) return null;
  await redis.del(key);
  const newAccessToken = signAccessToken(user.id);
  const newRefreshToken = signRefreshToken(user.id);
  await saveRefreshSession(newRefreshToken, user.id);
  return { accessToken: newAccessToken, refreshToken: newRefreshToken, user };
}

export async function logout(refreshToken: string): Promise<boolean> {
  const key = `${SESSION_PREFIX}${refreshToken}`;
  const n = await redis.del(key);
  return n > 0;
}
