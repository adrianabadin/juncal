import { createHmac, timingSafeEqual } from "node:crypto";

// Formato: userId.expiraEnMs.hmacSha256
const mac = (payload: string, secret: string) =>
  createHmac("sha256", secret).update(payload).digest("hex");

export function signSession(userId: string, secret: string, expiresAt: number): string {
  const payload = `${userId}.${expiresAt}`;
  return `${payload}.${mac(payload, secret)}`;
}

export function verifySession(value: string, secret: string, now: number): string | null {
  const [userId, expiresAt, signature, ...rest] = value.split(".");
  if (!secret || !userId || !expiresAt || !signature || rest.length) return null;
  const expected = Buffer.from(mac(`${userId}.${expiresAt}`, secret));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return Number(expiresAt) > now ? userId : null;
}
