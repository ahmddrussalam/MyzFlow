import "server-only";
import { revalidatePath } from "next/cache";
import { getAuth, type AuthContext } from "../auth/session";
import { AppError, type ActionResult } from "../errors";
import { getT } from "@/i18n/server";
import type { TFn } from "@/i18n/translate";

/**
 * Wraps every mutating Server Action:
 * 1. re-checks the session (actions are public endpoints; never trust the page),
 * 2. turns AppError into a friendly result and hides unexpected errors,
 * 3. refreshes rendered pages so totals, stock and lists update everywhere.
 */
export async function runAction<T>(fn: (auth: AuthContext) => Promise<T>): Promise<ActionResult<T>> {
  const auth = await getAuth();
  const t = await getT();
  if (!auth) return { ok: false, error: t("Sesi berakhir. Silakan login kembali.") };
  try {
    const data = await fn(auth);
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (err) {
    return toFailure(err, t);
  }
}

/** Turns an error into a result for the UI, translated to the visitor's language. */
export function toFailure(
  err: unknown,
  t: TFn = (k) => k,
): { ok: false; error: string; fieldErrors?: Record<string, string>; code?: string } {
  if (err instanceof AppError) {
    const fieldErrors = err.fieldErrors
      ? Object.fromEntries(Object.entries(err.fieldErrors).map(([k, v]) => [k, t(v)]))
      : undefined;
    return { ok: false, error: t(err.message), fieldErrors, code: err.code };
  }
  console.error("[MyzFlow] Unexpected action error", err);
  return { ok: false, error: t("Terjadi kesalahan di server. Coba lagi sebentar lagi.") };
}
