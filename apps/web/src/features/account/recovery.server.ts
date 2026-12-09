import "@tanstack/react-start/server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getCookie, setCookie } from "@tanstack/react-start/server";
import { dayjs } from "../../dates";
import { appOrigin, type RequestSupabase } from "../../server/supabase.server";

const cookieName = "profam-recovery";
const lifetimeSeconds = 15 * 60;

export function hasRecoveryConfig() {
  return (process.env.AUTH_RECOVERY_SECRET?.length ?? 0) >= 32;
}

function proofSignature(sessionId: string, expiry: string) {
  const secret = process.env.AUTH_RECOVERY_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("Password recovery is not configured.");
  return createHmac("sha256", secret)
    .update(`${sessionId}.${expiry}`)
    .digest("base64url");
}

async function sessionId(supabase: RequestSupabase) {
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.session_id;
  return typeof id === "string" ? id : undefined;
}

function writeRecoveryCookie(value: string, maxAge: number) {
  setCookie(cookieName, value, {
    httpOnly: true,
    secure: new URL(appOrigin()).protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function beginRecovery(supabase: RequestSupabase) {
  if (!hasRecoveryConfig()) return false;
  const id = await sessionId(supabase);
  if (!id) return false;
  const expiry = String(dayjs.utc().add(lifetimeSeconds, "second").unix());
  writeRecoveryCookie(
    `${expiry}.${proofSignature(id, expiry)}`,
    lifetimeSeconds,
  );
  return true;
}

export async function hasRecoveryProof(supabase: RequestSupabase) {
  const [expiry, signature] = getCookie(cookieName)?.split(".") ?? [];
  if (
    !hasRecoveryConfig() ||
    !expiry ||
    !signature ||
    !/^\d+$/.test(expiry) ||
    Number(expiry) <= dayjs.utc().unix()
  )
    return false;
  const id = await sessionId(supabase);
  if (!id) return false;
  const actual = Buffer.from(signature);
  const expected = Buffer.from(proofSignature(id, expiry));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function clearRecovery() {
  writeRecoveryCookie("", 0);
}
