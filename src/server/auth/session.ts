import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "../db";
import { getLocale } from "@/i18n/server";
import { isCurrency, type Currency } from "@/lib/money";
import { getUserStore, validateSession } from "../services/auth";
import type { ServiceCtx } from "../services/context";

export const SESSION_COOKIE = "myzflow_session";

export async function setSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export type AuthContext = NonNullable<Awaited<ReturnType<typeof getAuth>>>;

/**
 * The Data Access Layer entry point: resolves the cookie to a user and their
 * store. Memoised per request with React `cache`, so layouts and pages share it.
 */
export const getAuth = cache(async () => {
  const token = await getSessionToken();
  if (!token) return null;
  const db = await getDb();
  const session = await validateSession(db, token);
  if (!session) return null;
  const membership = await getUserStore(db, session.userId);
  if (!membership) return null;
  const currency: Currency = isCurrency(membership.settings.currency) ? membership.settings.currency : "IDR";
  const ctx: ServiceCtx = { db, userId: membership.user.id, storeId: membership.store.id, currency };
  return { ...membership, ctx, currency, locale: await getLocale() };
});

/** For pages and layouts: redirects to /login when there is no valid session. */
export async function requireAuth() {
  const auth = await getAuth();
  if (!auth) redirect("/login");
  return auth;
}
