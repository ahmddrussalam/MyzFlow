import { z } from "zod";

/** An error whose message is safe and useful to show to the user. */
export class AppError extends Error {
  constructor(
    message: string,
    public fieldErrors?: Record<string, string>,
    /** Machine-readable reason, for UIs that react to a specific case. */
    public code?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; code?: string };

/** Validates input with Zod and turns issues into a user-facing AppError. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    fieldErrors[key] ??= issue.message;
  }
  const first = result.error.issues[0]?.message ?? "Input tidak valid";
  throw new AppError(first, fieldErrors);
}

export function assertFound<T>(value: T | undefined | null, what = "Data"): T {
  if (value === undefined || value === null) throw new AppError(`${what} tidak ditemukan`);
  return value;
}
