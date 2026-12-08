"use server";

import {
  createCashCategory,
  createCashEntry,
  deleteCashCategory,
  deleteCashEntry,
  updateCashCategory,
  updateCashEntry,
  type Direction,
} from "../services/cash";
import { createContact, deleteContact, updateContact, type ContactKind } from "../services/contacts";
import {
  createManualDebt,
  payDebt,
  updateDebt,
  voidDebtPayment,
  voidManualDebt,
  type DebtKind,
} from "../services/debts";
import { createPurchase, voidPurchase } from "../services/purchases";
import { correctSale, createSale, updateSaleNote, voidSale } from "../services/sales";
import { purgeFromTrash, restoreFromTrash } from "../services/trash";
import { updatePreferences, updateStoreProfile } from "../services/settings";
import { AppError } from "../errors";
import { runAction } from "./run";

const directions = new Set<Direction>(["in", "out"]);
const contactKinds = new Set<ContactKind>(["customer", "supplier"]);
const debtKinds = new Set<DebtKind>(["receivable", "payable"]);

function check<T>(set: Set<T>, value: T) {
  if (!set.has(value)) throw new AppError("Permintaan tidak valid");
  return value;
}

// Sales & purchases
export async function createSaleAction(input: unknown) {
  return runAction(async ({ ctx }) => ({ id: (await createSale(ctx, input)).id }));
}
export async function correctSaleAction(id: string, input: unknown) {
  return runAction(async ({ ctx }) => ({ id: (await correctSale(ctx, id, input)).id }));
}
export async function voidSaleAction(id: string, input: unknown) {
  return runAction(async ({ ctx }) => {
    await voidSale(ctx, id, input);
  });
}
export async function updateSaleNoteAction(id: string, input: unknown) {
  return runAction(({ ctx }) => updateSaleNote(ctx, id, input));
}
export async function createPurchaseAction(input: unknown) {
  return runAction(async ({ ctx }) => ({ id: (await createPurchase(ctx, input)).id }));
}
export async function voidPurchaseAction(id: string, input: unknown) {
  return runAction(({ ctx }) => voidPurchase(ctx, id, input));
}

// Cash book
export async function createCashEntryAction(direction: Direction, input: unknown) {
  return runAction(async ({ ctx }) => ({ id: (await createCashEntry(ctx, check(directions, direction), input)).id }));
}
export async function updateCashEntryAction(id: string, input: unknown) {
  return runAction(({ ctx }) => updateCashEntry(ctx, id, input));
}
export async function deleteCashEntryAction(id: string) {
  return runAction(({ ctx }) => deleteCashEntry(ctx, id));
}
export async function createCashCategoryAction(input: unknown) {
  return runAction(async ({ ctx }) => ({ id: (await createCashCategory(ctx, input)).id }));
}
export async function updateCashCategoryAction(id: string, input: unknown) {
  return runAction(({ ctx }) => updateCashCategory(ctx, id, input));
}
export async function deleteCashCategoryAction(id: string) {
  return runAction(({ ctx }) => deleteCashCategory(ctx, id));
}

// Contacts
export async function createContactAction(kind: ContactKind, input: unknown) {
  return runAction(async ({ ctx }) => {
    const row = await createContact(ctx, check(contactKinds, kind), input);
    return { id: row.id, name: row.name };
  });
}
export async function updateContactAction(kind: ContactKind, id: string, input: unknown) {
  return runAction(({ ctx }) => updateContact(ctx, check(contactKinds, kind), id, input));
}
export async function deleteContactAction(kind: ContactKind, id: string) {
  return runAction(({ ctx }) => deleteContact(ctx, check(contactKinds, kind), id));
}

// Debts
export async function createDebtAction(kind: DebtKind, input: unknown) {
  return runAction(async ({ ctx }) => ({ id: await createManualDebt(ctx, check(debtKinds, kind), input) }));
}
export async function updateDebtAction(kind: DebtKind, id: string, input: unknown) {
  return runAction(({ ctx }) => updateDebt(ctx, check(debtKinds, kind), id, input));
}
export async function payDebtAction(kind: DebtKind, id: string, input: unknown) {
  return runAction(({ ctx }) => payDebt(ctx, check(debtKinds, kind), id, input));
}
export async function voidDebtPaymentAction(kind: DebtKind, paymentId: string, input: unknown) {
  return runAction(({ ctx }) => voidDebtPayment(ctx, check(debtKinds, kind), paymentId, input));
}
export async function voidDebtAction(kind: DebtKind, id: string, input: unknown) {
  return runAction(({ ctx }) => voidManualDebt(ctx, check(debtKinds, kind), id, input));
}

// Trash & settings
export async function restoreTrashAction(input: unknown) {
  return runAction(({ ctx }) => restoreFromTrash(ctx, input));
}
export async function purgeTrashAction(input: unknown) {
  return runAction(({ ctx }) => purgeFromTrash(ctx, input));
}
export async function updateStoreProfileAction(input: unknown) {
  return runAction(({ ctx }) => updateStoreProfile(ctx, input));
}
export async function updatePreferencesAction(input: unknown) {
  return runAction(({ ctx }) => updatePreferences(ctx, input));
}
