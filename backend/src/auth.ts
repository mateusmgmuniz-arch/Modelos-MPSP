import jwt from "jsonwebtoken";
import { dbNow, dbId } from "./db.js";
import db from "./db.js";

const jwtSecret = process.env.JWT_SECRET || "dev-secret";
const refreshSecret = process.env.JWT_REFRESH_SECRET || "dev-refresh-secret";
const accessTtl = process.env.JWT_TTL || "15m";
const refreshTtlHours = Number(process.env.JWT_REFRESH_TTL_HOURS || 72);

export const signAccessToken = (payload: { userId: string; role: string }) =>
  jwt.sign(payload, jwtSecret, { expiresIn: accessTtl });

export const signRefreshToken = (payload: { userId: string; role: string }) => {
  const token = jwt.sign(payload, refreshSecret, { expiresIn: `${refreshTtlHours}h` });
  const expiresAt = new Date(Date.now() + refreshTtlHours * 60 * 60 * 1000).toISOString();
  db.prepare(
    "INSERT INTO refresh_tokens (id, user_id, token, expires_at, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(dbId(), payload.userId, token, expiresAt, dbNow());
  return token;
};

export const verifyAccessToken = (token: string) =>
  jwt.verify(token, jwtSecret) as { userId: string; role: string };

export const verifyRefreshToken = (token: string) =>
  jwt.verify(token, refreshSecret) as { userId: string; role: string };

export const isRefreshTokenValid = (token: string) => {
  const row = db.prepare("SELECT * FROM refresh_tokens WHERE token = ?").get(token) as
    | { token: string; expires_at: string }
    | undefined;
  if (!row) return false;
  return new Date(row.expires_at).getTime() > Date.now();
};

export const revokeRefreshToken = (token: string) => {
  db.prepare("DELETE FROM refresh_tokens WHERE token = ?").run(token);
};
