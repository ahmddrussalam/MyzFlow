import type { Db } from "../db/client";
import { activityLogs } from "../db/schema";
import type { Currency } from "@/lib/money";

/** Who is acting, for which store. Always derived from the session, never from user input. */
export interface ServiceCtx {
  db: Db;
  userId: string;
  storeId: string;
  /** The store's currency, for messages that show amounts. Defaults to IDR. */
  currency?: Currency;
}

/** Runs `fn` inside one database transaction: all of it commits, or none of it does. */
export function inTx<T>(ctx: ServiceCtx, fn: (tx: ServiceCtx) => Promise<T>): Promise<T> {
  return ctx.db.transaction((tx) => fn({ ...ctx, db: tx as unknown as Db }));
}

export interface ActivityInput {
  action: string;
  entityType: string;
  entityId?: string | null;
  entityLabel?: string | null;
  before?: unknown;
  after?: unknown;
}

export async function logActivity(ctx: ServiceCtx, input: ActivityInput) {
  await ctx.db.insert(activityLogs).values({
    storeId: ctx.storeId,
    userId: ctx.userId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    entityLabel: input.entityLabel ?? null,
    before: input.before ?? null,
    after: input.after ?? null,
  });
}
