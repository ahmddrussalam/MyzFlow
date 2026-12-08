import "server-only";
import { revalidatePath } from "next/cache";
import { getAuth, type AuthContext } from "../auth/session";
import { AppError, type ActionResult } from "../errors";

/**
 * Wraps every mutating Server Action:
 * 1. re-checks the session (actions are public endpoints; never trust the page),
 * 2. turns AppError into a friendly result and hides unexpected errors,
 * 3. refreshes rendered pages so totals, stock and lists update everywhere.
 */
export async function runAction<T>(fn: (auth: AuthContext) => Promise<T>): Promise<ActionResult<T>> {
  const auth = await getAuth();
  if (!auth) return { ok: false, error: "Sesi berakhir. Silakan login kembali." };
  try {
    const data = await fn(auth);
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (err) {
    return toFailure(err);
  }
}

export function toFailure(err: unknown): { ok: false; error: string; fieldErrors?: Record<string, string>; code?: string } {
  if (err instanceof AppError) return { ok: false, error: err.message, fieldErrors: err.fieldErrors, code: err.code };
  console.error("[MyzFlow] Unexpected action error", err);
  return { ok: false, error: "Terjadi kesalahan di server. Coba lagi sebentar lagi." };
}
