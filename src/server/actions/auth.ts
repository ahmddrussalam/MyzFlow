"use server";

import { redirect } from "next/navigation";
import { getDb } from "../db";
import { clearSessionCookie, getSessionToken, setSessionCookie } from "../auth/session";
import {
  changePassword,
  createSession,
  deleteSession,
  loginUser,
  registerUser,
  updateProfile,
} from "../services/auth";
import type { ActionResult } from "../errors";
import { runAction, toFailure } from "./run";

export async function registerAction(input: unknown): Promise<ActionResult> {
  try {
    const db = await getDb();
    const { userId } = await registerUser(db, input);
    const { token, expiresAt } = await createSession(db, userId);
    await setSessionCookie(token, expiresAt);
  } catch (err) {
    return toFailure(err);
  }
  redirect("/dashboard");
}

export async function loginAction(input: unknown): Promise<ActionResult> {
  try {
    const db = await getDb();
    const { userId } = await loginUser(db, input);
    const { token, expiresAt } = await createSession(db, userId);
    await setSessionCookie(token, expiresAt);
  } catch (err) {
    return toFailure(err);
  }
  redirect("/dashboard");
}

/** One-click login into the seeded demo store, only when DEMO_LOGIN=true. */
export async function demoLoginAction(): Promise<ActionResult> {
  if (process.env.DEMO_LOGIN !== "true") return { ok: false, error: "Akun demo tidak aktif" };
  return loginAction({
    email: process.env.DEMO_EMAIL ?? "demo@myzflow.app",
    password: process.env.DEMO_PASSWORD ?? "demo12345",
  });
}

export async function logoutAction() {
  const token = await getSessionToken();
  if (token) await deleteSession(await getDb(), token);
  await clearSessionCookie();
  redirect("/login");
}

export async function changePasswordAction(input: unknown) {
  return runAction(async ({ ctx }) => changePassword(ctx, input, await getSessionToken()));
}

export async function updateProfileAction(input: unknown) {
  return runAction(({ ctx }) => updateProfile(ctx, input));
}
