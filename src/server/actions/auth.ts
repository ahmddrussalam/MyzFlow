"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "../db";
import { clearSessionCookie, getSessionToken, setSessionCookie } from "../auth/session";
import {
  assertCanRegister,
  changePassword,
  createSession,
  deleteSession,
  loginUser,
  recordRegistration,
  registerUser,
  updateProfile,
} from "../services/auth";
import { AppError, type ActionResult } from "../errors";
import { runAction, toFailure } from "./run";
import { getLocale, getT } from "@/i18n/server";

const DEMO_EMAIL = () => (process.env.DEMO_EMAIL ?? "demo@myzflow.app").toLowerCase();

/** Client address for rate limiting. Hosting platforms (e.g. Vercel) set x-forwarded-for. */
async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

export async function registerAction(input: unknown): Promise<ActionResult> {
  try {
    const db = await getDb();
    const ip = await clientIp();
    await assertCanRegister(db, ip);
    const { userId } = await registerUser(db, { ...(input as object), locale: await getLocale() });
    await recordRegistration(db, ip);
    const { token, expiresAt } = await createSession(db, userId);
    await setSessionCookie(token, expiresAt);
  } catch (err) {
    return toFailure(err, await getT());
  }
  redirect("/dashboard");
}

export async function loginAction(input: unknown): Promise<ActionResult> {
  try {
    const db = await getDb();
    const { userId } = await loginUser(db, input, { ip: await clientIp() });
    const { token, expiresAt } = await createSession(db, userId);
    await setSessionCookie(token, expiresAt);
  } catch (err) {
    return toFailure(err, await getT());
  }
  redirect("/dashboard");
}

/** One-click login into the seeded demo store, only when DEMO_LOGIN=true. */
export async function demoLoginAction(): Promise<ActionResult> {
  if (process.env.DEMO_LOGIN !== "true") return { ok: false, error: (await getT())("Akun demo tidak aktif") };
  return loginAction({ email: DEMO_EMAIL(), password: process.env.DEMO_PASSWORD ?? "demo12345" });
}

export async function logoutAction() {
  const token = await getSessionToken();
  if (token) await deleteSession(await getDb(), token);
  await clearSessionCookie();
  redirect("/login");
}

/** The public demo account is shared: visitors must not be able to lock others out of it. */
function assertNotDemo(email: string) {
  if (process.env.DEMO_LOGIN === "true" && email.toLowerCase() === DEMO_EMAIL()) {
    throw new AppError("Email dan password akun demo tidak bisa diubah. Daftar akun sendiri untuk mencoba fitur ini.");
  }
}

export async function changePasswordAction(input: unknown) {
  return runAction(async ({ ctx, user }) => {
    assertNotDemo(user.email);
    await changePassword(ctx, input, await getSessionToken());
  });
}

export async function updateProfileAction(input: unknown) {
  return runAction(async ({ ctx, user }) => {
    assertNotDemo(user.email);
    await updateProfile(ctx, input);
  });
}
