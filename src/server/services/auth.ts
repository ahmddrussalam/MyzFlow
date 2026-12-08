import { createHash, randomBytes } from "node:crypto";
import { and, asc, count, eq, gt, ne } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/client";
import {
  cashCategories,
  loginAttempts,
  sessions,
  storeMembers,
  storeSettings,
  stores,
  users,
} from "../db/schema";
import { hashPassword, verifyPassword } from "../auth/password";
import { AppError, parseInput } from "../errors";
import { logActivity, type ServiceCtx } from "./context";

export const SESSION_DAYS = 30;
const DAY_MS = 86_400_000;
const LOGIN_WINDOW_MS = 15 * 60_000;
const MAX_FAILED_LOGINS = 5;

const email = z.string().trim().toLowerCase().pipe(z.email("Format email tidak valid"));
const password = z.string().min(8, "Password minimal 8 karakter").max(200, "Password terlalu panjang");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(80),
  email,
  password,
  storeName: z.string().trim().min(2, "Nama toko minimal 2 karakter").max(80),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password wajib diisi"),
});

export const DEFAULT_CASH_CATEGORIES: Array<{
  direction: "in" | "out";
  name: string;
  systemKey?: string;
  countsAsRevenue?: boolean;
  isOperating?: boolean;
}> = [
  { direction: "in", name: "Penjualan", systemKey: "sale" },
  { direction: "in", name: "Pembayaran piutang", systemKey: "receivable_payment" },
  { direction: "in", name: "Modal tambahan" },
  { direction: "in", name: "Pendapatan lainnya", countsAsRevenue: true },
  { direction: "out", name: "Pembelian stok", systemKey: "purchase" },
  { direction: "out", name: "Pembayaran utang", systemKey: "payable_payment" },
  { direction: "out", name: "Listrik", isOperating: true },
  { direction: "out", name: "Air", isOperating: true },
  { direction: "out", name: "Internet", isOperating: true },
  { direction: "out", name: "Transportasi", isOperating: true },
  { direction: "out", name: "Gaji", isOperating: true },
  { direction: "out", name: "Operasional", isOperating: true },
  { direction: "out", name: "Biaya lainnya", isOperating: true },
  { direction: "out", name: "Pengambilan pribadi (prive)" },
];

export async function registerUser(db: Db, rawInput: unknown) {
  const input = parseInput(registerSchema, rawInput);
  const passwordHash = await hashPassword(input.password);

  return db.transaction(async (tx) => {
    const existing = await tx.select({ id: users.id }).from(users).where(eq(users.email, input.email));
    if (existing.length > 0) {
      throw new AppError("Email sudah terdaftar", { email: "Email sudah terdaftar" });
    }
    const [user] = await tx
      .insert(users)
      .values({ email: input.email, name: input.name, passwordHash })
      .returning({ id: users.id });
    const [store] = await tx.insert(stores).values({ name: input.storeName }).returning({ id: stores.id });
    await tx.insert(storeMembers).values({ storeId: store.id, userId: user.id, role: "owner" });
    await tx.insert(storeSettings).values({ storeId: store.id });
    await tx.insert(cashCategories).values(
      DEFAULT_CASH_CATEGORIES.map((c) => ({
        storeId: store.id,
        direction: c.direction,
        name: c.name,
        systemKey: c.systemKey ?? null,
        countsAsRevenue: c.countsAsRevenue ?? false,
        isOperating: c.isOperating ?? false,
      })),
    );
    const ctx: ServiceCtx = { db: tx as unknown as Db, userId: user.id, storeId: store.id };
    await logActivity(ctx, {
      action: "store.created",
      entityType: "store",
      entityId: store.id,
      entityLabel: input.storeName,
    });
    return { userId: user.id, storeId: store.id };
  });
}

// A real hash of a random password, so unknown emails take as long as wrong passwords.
let dummyHash: Promise<string> | undefined;

export async function loginUser(db: Db, rawInput: unknown): Promise<{ userId: string }> {
  const input = parseInput(loginSchema, rawInput);
  const since = new Date(Date.now() - LOGIN_WINDOW_MS);
  const [{ failed }] = await db
    .select({ failed: count() })
    .from(loginAttempts)
    .where(
      and(eq(loginAttempts.email, input.email), eq(loginAttempts.success, false), gt(loginAttempts.createdAt, since)),
    );
  if (failed >= MAX_FAILED_LOGINS) {
    throw new AppError("Terlalu banyak percobaan login. Coba lagi dalam 15 menit.");
  }

  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, input.email));
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  const valid = await verifyPassword(input.password, user?.passwordHash ?? (await dummyHash));

  await db.insert(loginAttempts).values({ email: input.email, success: Boolean(user && valid) });
  if (!user || !valid) throw new AppError("Email atau password salah");
  return { userId: user.id };
}

// ───────────────────────────── Sessions ─────────────────────────────

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(db: Db, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
  await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

/** Returns the session's user, sliding the expiry forward when it is past half-life. */
export async function validateSession(db: Db, token: string) {
  const id = hashToken(token);
  const [row] = await db
    .select({ userId: sessions.userId, expiresAt: sessions.expiresAt })
    .from(sessions)
    .where(eq(sessions.id, id));
  if (!row) return null;
  if (row.expiresAt.getTime() <= Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, id));
    return null;
  }
  let expiresAt = row.expiresAt;
  if (expiresAt.getTime() - Date.now() < (SESSION_DAYS / 2) * DAY_MS) {
    expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
    await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, id));
  }
  return { userId: row.userId, expiresAt };
}

export async function deleteSession(db: Db, token: string) {
  await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
}

/** The store a user works in. v1: their first membership (one store per account). */
export async function getUserStore(db: Db, userId: string) {
  const [row] = await db
    .select({
      user: { id: users.id, name: users.name, email: users.email },
      store: { id: stores.id, name: stores.name, address: stores.address, phone: stores.phone },
      role: storeMembers.role,
      settings: {
        currency: storeSettings.currency,
        dateFormat: storeSettings.dateFormat,
        timezoneOffsetMin: storeSettings.timezoneOffsetMin,
        defaultMinStock: storeSettings.defaultMinStock,
        receiptFooter: storeSettings.receiptFooter,
      },
    })
    .from(storeMembers)
    .innerJoin(users, eq(users.id, storeMembers.userId))
    .innerJoin(stores, eq(stores.id, storeMembers.storeId))
    .innerJoin(storeSettings, eq(storeSettings.storeId, stores.id))
    .where(eq(storeMembers.userId, userId))
    .orderBy(asc(storeMembers.createdAt))
    .limit(1);
  return row ?? null;
}

// ───────────────────────────── Account ─────────────────────────────

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Password lama wajib diisi"),
    newPassword: password,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Konfirmasi password tidak sama",
    path: ["confirmPassword"],
  });

export async function changePassword(ctx: ServiceCtx, rawInput: unknown, keepSessionToken?: string) {
  const input = parseInput(changePasswordSchema, rawInput);
  const [user] = await ctx.db.select().from(users).where(eq(users.id, ctx.userId));
  if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw new AppError("Password lama salah", { currentPassword: "Password lama salah" });
  }
  const passwordHash = await hashPassword(input.newPassword);
  await ctx.db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, ctx.userId));
  // Sign out every other device.
  const keep = keepSessionToken ? hashToken(keepSessionToken) : "";
  await ctx.db.delete(sessions).where(and(eq(sessions.userId, ctx.userId), ne(sessions.id, keep)));
  await logActivity(ctx, { action: "account.password_changed", entityType: "user", entityId: ctx.userId });
}

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(80),
  email,
});

export async function updateProfile(ctx: ServiceCtx, rawInput: unknown) {
  const input = parseInput(profileSchema, rawInput);
  const [before] = await ctx.db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, ctx.userId));
  if (input.email !== before.email) {
    const taken = await ctx.db.select({ id: users.id }).from(users).where(eq(users.email, input.email));
    if (taken.length) throw new AppError("Email sudah dipakai akun lain", { email: "Email sudah dipakai" });
  }
  await ctx.db
    .update(users)
    .set({ name: input.name, email: input.email, updatedAt: new Date() })
    .where(eq(users.id, ctx.userId));
  await logActivity(ctx, {
    action: "account.updated",
    entityType: "user",
    entityId: ctx.userId,
    entityLabel: input.name,
    before,
    after: input,
  });
}
