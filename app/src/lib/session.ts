import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { hashPassword, verifyPassword } from "@/lib/password";

export { hashPassword, verifyPassword };

const DEV_SECRET = "dev-only-secret-change-in-production";

/**
 * The cookie is an HMAC of the user id, so anyone who knows the secret can forge
 * a session. That is fine for `npm run dev` on your own machine and fatal on a
 * public host, where this file is published in the repository: outside
 * development the secret must be supplied, and we would rather crash on the
 * first login than silently accept a forged cookie.
 */
function signingSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === "development") return DEV_SECRET;
  throw new Error("SESSION_SECRET is not set — refusing to sign or read a session cookie.");
}

const sign = (value: string): string =>
  createHmac("sha256", signingSecret()).update(value).digest("hex").slice(0, 32);

const pack = (value: string): string => `${value}.${sign(value)}`;

const unpack = (token: string | undefined): string | null => {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot < 0) return null;
  const value = token.slice(0, dot);
  return sign(value) === token.slice(dot + 1) ? value : null;
};

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
};

export const CUSTOMER_COOKIE = "md_session";
export const ADMIN_COOKIE = "md_admin";
export const CITY_COOKIE = "md_city";

export async function readSessionId(cookieName: string): Promise<number | null> {
  const store = await cookies();
  const value = unpack(store.get(cookieName)?.value);
  const id = value ? Number(value) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function writeSession(cookieName: string, id: number): Promise<void> {
  const store = await cookies();
  store.set(cookieName, pack(String(id)), COOKIE_OPTS);
}

export async function clearSession(cookieName: string): Promise<void> {
  const store = await cookies();
  store.delete(cookieName);
}
