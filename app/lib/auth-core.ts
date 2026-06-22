// Pure auth helpers (no next/headers), so the seed and any module can use them.
// Passwords: scrypt (built into Node, no dependency). Sessions: HMAC-signed cookie value.

import { scryptSync, randomBytes, timingSafeEqual, createHmac } from "crypto";
import { readFileSync, writeFileSync } from "fs";

// Never ship a shared/guessable secret. Use AUTH_SECRET if provided, otherwise generate a
// unique random secret per install and persist it next to the data (outside the app bundle).
function resolveSecret(): string {
  const env = process.env.AUTH_SECRET;
  if (env && env.length >= 24) return env;
  const file = process.env.AUTH_SECRET_FILE || ".auth-secret";
  try { const v = readFileSync(file, "utf8").trim(); if (v.length >= 24) return v; } catch { /* not created yet */ }
  const generated = randomBytes(48).toString("hex");
  try { writeFileSync(file, generated, { mode: 0o600 }); } catch { /* read-only fs: stay in-memory */ }
  return generated;
}
const SECRET = resolveSecret();

export function hashPassword(pw: string): string {
  const salt = randomBytes(16).toString("hex");
  const h = scryptSync(pw, salt, 64).toString("hex");
  return `${salt}:${h}`;
}

export function verifyPassword(pw: string, stored: string): boolean {
  const [salt, h] = (stored || "").split(":");
  if (!salt || !h) return false;
  const calc = scryptSync(pw, salt, 64);
  const a = Buffer.from(h, "hex");
  return a.length === calc.length && timingSafeEqual(a, calc);
}

export interface SessionData { uid: number; name: string; role: string; exp?: number }

export function signSession(payload: SessionData): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verifySession(token: string | undefined): SessionData | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expect = createHmac("sha256", SECRET).update(body).digest("base64url");
  if (mac.length !== expect.length || !timingSafeEqual(Buffer.from(mac), Buffer.from(expect))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionData;
    if (data.exp && Date.now() > data.exp) return null; // expired
    return data;
  } catch { return null; }
}

// ---- roles & permissions ----
export type Role = "developer" | "owner" | "accountant" | "employee";

export const ROLE_LABEL: Record<string, string> = {
  developer: "برنامه‌نویس (ادمین)",
  owner: "مدیر",
  accountant: "حسابدار",
  employee: "فروشنده",
};

// Which areas each role may access. '*' = everything.
const PERMS: Record<string, string[]> = {
  developer: ["*"],
  owner: ["sales", "products", "customers", "suppliers", "reports", "users", "settings", "birthdays"],
  accountant: ["sales", "customers", "suppliers", "reports", "birthdays"],
  employee: ["sales", "products", "customers", "birthdays"],
};

export function can(role: string | undefined, area: string): boolean {
  const p = PERMS[role ?? ""] ?? [];
  return p.includes("*") || p.includes(area);
}
