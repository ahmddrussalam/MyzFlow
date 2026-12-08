"use server";

import {
  adjustStock,
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  updateCategory,
  updateProduct,
} from "../services/inventory";
import { runAction } from "./run";

export async function createCategoryAction(input: unknown) {
  return runAction(async ({ ctx }) => ({ id: (await createCategory(ctx, input)).id }));
}

export async function updateCategoryAction(id: string, input: unknown) {
  return runAction(({ ctx }) => updateCategory(ctx, id, input));
}

export async function deleteCategoryAction(id: string) {
  return runAction(({ ctx }) => deleteCategory(ctx, id));
}

export async function createProductAction(input: unknown) {
  return runAction(async ({ ctx }) => ({ id: (await createProduct(ctx, input)).id }));
}

export async function updateProductAction(id: string, input: unknown) {
  return runAction(({ ctx }) => updateProduct(ctx, id, input));
}

export async function deleteProductAction(id: string) {
  return runAction(({ ctx }) => deleteProduct(ctx, id));
}

export async function adjustStockAction(input: unknown) {
  return runAction(({ ctx }) => adjustStock(ctx, input));
}
