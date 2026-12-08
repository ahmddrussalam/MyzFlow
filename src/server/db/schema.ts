import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/*
 * Conventions
 * - Money is stored as bigint whole Rupiah (IDR has no minor unit in practice).
 * - Stock quantities are integers in the product's BASE unit (smallest unit),
 *   so unit conversion never produces rounding errors.
 * - Every business table carries store_id; every query is scoped by it.
 */

const id = () => uuid("id").primaryKey().defaultRandom();
const money = (name: string) => bigint(name, { mode: "number" }).notNull().default(0);
const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () => ts("updated_at").notNull().defaultNow();
const storeRef = () =>
  uuid("store_id")
    .notNull()
    .references(() => stores.id, { onDelete: "cascade" });
const userRef = (name: string) => uuid(name).references(() => users.id, { onDelete: "set null" });

export const memberRole = pgEnum("member_role", ["owner", "staff"]);
export const paymentMethod = pgEnum("payment_method", ["cash", "transfer", "qris"]);
export const cashDirection = pgEnum("cash_direction", ["in", "out"]);
export const cashSource = pgEnum("cash_source", [
  "manual",
  "sale",
  "receivable_payment",
  "purchase",
  "payable_payment",
]);
export const movementType = pgEnum("movement_type", [
  "opening",
  "purchase",
  "purchase_void",
  "sale",
  "sale_void",
  "adjustment",
]);
export const docStatus = pgEnum("doc_status", ["completed", "voided"]);

// ───────────────────────────── Identity ─────────────────────────────

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    // sha256 of the cookie token; the raw token is never stored.
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: id(),
    email: text("email").notNull(),
    success: boolean("success").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("login_attempts_email_idx").on(t.email, t.createdAt)],
);

export const stores = pgTable("stores", {
  id: id(),
  name: text("name").notNull(),
  address: text("address"),
  phone: text("phone"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const storeMembers = pgTable(
  "store_members",
  {
    storeId: storeRef(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: memberRole("role").notNull().default("owner"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.userId] }), index("store_members_user_idx").on(t.userId)],
);

export const storeSettings = pgTable("store_settings", {
  storeId: uuid("store_id")
    .primaryKey()
    .references(() => stores.id, { onDelete: "cascade" }),
  currency: text("currency").notNull().default("IDR"),
  dateFormat: text("date_format").notNull().default("dd/MM/yyyy"),
  // Minutes east of UTC. 420 = WIB, 480 = WITA, 540 = WIT. Indonesia has no DST.
  timezoneOffsetMin: integer("timezone_offset_min").notNull().default(420),
  defaultMinStock: integer("default_min_stock").notNull().default(5),
  receiptFooter: text("receipt_footer"),
  updatedAt: updatedAt(),
});

// ───────────────────────────── Inventory ─────────────────────────────

export const productCategories = pgTable(
  "product_categories",
  {
    id: id(),
    storeId: storeRef(),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
    deletedBy: userRef("deleted_by"),
  },
  (t) => [
    uniqueIndex("product_categories_name_uq")
      .on(t.storeId, sql`lower(${t.name})`)
      .where(sql`${t.deletedAt} is null`),
    index("product_categories_store_idx").on(t.storeId),
  ],
);

export const products = pgTable(
  "products",
  {
    id: id(),
    storeId: storeRef(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => productCategories.id),
    name: text("name").notNull(),
    sku: text("sku"),
    baseUnit: text("base_unit").notNull(),
    // Prices are per BASE unit. Larger units carry their own sell price.
    buyPrice: money("buy_price"),
    sellPrice: money("sell_price"),
    stockQty: integer("stock_qty").notNull().default(0),
    minStock: integer("min_stock").notNull().default(0),
    description: text("description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
    deletedBy: userRef("deleted_by"),
  },
  (t) => [
    check("products_stock_non_negative", sql`${t.stockQty} >= 0`),
    check("products_prices_non_negative", sql`${t.buyPrice} >= 0 and ${t.sellPrice} >= 0`),
    check("products_min_stock_non_negative", sql`${t.minStock} >= 0`),
    uniqueIndex("products_sku_uq")
      .on(t.storeId, sql`lower(${t.sku})`)
      .where(sql`${t.deletedAt} is null and ${t.sku} is not null`),
    index("products_store_category_idx").on(t.storeId, t.categoryId),
    index("products_store_name_idx").on(t.storeId, t.name),
  ],
);

export const productUnits = pgTable(
  "product_units",
  {
    id: id(),
    storeId: storeRef(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // How many BASE units one of this unit contains (e.g. 1 dus = 120 pcs).
    factor: integer("factor").notNull(),
    sellPrice: money("sell_price"),
  },
  (t) => [
    check("product_units_factor_gt_one", sql`${t.factor} > 1`),
    uniqueIndex("product_units_name_uq").on(t.productId, sql`lower(${t.name})`),
  ],
);

export const inventoryMovements = pgTable(
  "inventory_movements",
  {
    id: id(),
    storeId: storeRef(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    type: movementType("type").notNull(),
    qtyChange: integer("qty_change").notNull(),
    qtyBefore: integer("qty_before").notNull(),
    qtyAfter: integer("qty_after").notNull(),
    reason: text("reason"),
    refType: text("ref_type"),
    refId: uuid("ref_id"),
    createdBy: userRef("created_by"),
    createdAt: createdAt(),
  },
  (t) => [
    index("inventory_movements_product_idx").on(t.storeId, t.productId, t.createdAt),
    index("inventory_movements_store_idx").on(t.storeId, t.createdAt),
  ],
);

// ───────────────────────────── Contacts ─────────────────────────────

export const customers = pgTable(
  "customers",
  {
    id: id(),
    storeId: storeRef(),
    name: text("name").notNull(),
    phone: text("phone"),
    note: text("note"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
    deletedBy: userRef("deleted_by"),
  },
  (t) => [index("customers_store_idx").on(t.storeId, t.name)],
);

export const suppliers = pgTable(
  "suppliers",
  {
    id: id(),
    storeId: storeRef(),
    name: text("name").notNull(),
    phone: text("phone"),
    note: text("note"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
    deletedBy: userRef("deleted_by"),
  },
  (t) => [index("suppliers_store_idx").on(t.storeId, t.name)],
);

// ───────────────────────────── Sales ─────────────────────────────

export const sales = pgTable(
  "sales",
  {
    id: id(),
    storeId: storeRef(),
    number: text("number").notNull(),
    occurredAt: ts("occurred_at").notNull().defaultNow(),
    customerId: uuid("customer_id").references(() => customers.id),
    subtotal: money("subtotal"),
    discount: money("discount"),
    total: money("total"),
    paid: money("paid"),
    note: text("note"),
    status: docStatus("status").notNull().default("completed"),
    replacesSaleId: uuid("replaces_sale_id"),
    createdBy: userRef("created_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    voidedAt: ts("voided_at"),
    voidedBy: userRef("voided_by"),
    voidReason: text("void_reason"),
  },
  (t) => [
    uniqueIndex("sales_number_uq").on(t.storeId, t.number),
    index("sales_store_date_idx").on(t.storeId, t.occurredAt),
    check("sales_amounts_valid", sql`${t.total} >= 0 and ${t.paid} >= 0 and ${t.paid} <= ${t.total}`),
  ],
);

export const saleItems = pgTable(
  "sale_items",
  {
    id: id(),
    storeId: storeRef(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    // Snapshots: the receipt must not change when the product is renamed or repriced.
    productName: text("product_name").notNull(),
    unitName: text("unit_name").notNull(),
    unitFactor: integer("unit_factor").notNull(),
    qty: integer("qty").notNull(),
    baseQty: integer("base_qty").notNull(),
    unitPrice: money("unit_price"),
    discount: money("discount"),
    subtotal: money("subtotal"),
    // Cost of goods sold (HPP) frozen at sale time.
    costTotal: money("cost_total"),
  },
  (t) => [
    index("sale_items_sale_idx").on(t.saleId),
    index("sale_items_product_idx").on(t.storeId, t.productId),
    check("sale_items_qty_positive", sql`${t.qty} > 0 and ${t.baseQty} > 0`),
  ],
);

// ───────────────────────────── Purchases ─────────────────────────────

export const purchases = pgTable(
  "purchases",
  {
    id: id(),
    storeId: storeRef(),
    number: text("number").notNull(),
    occurredAt: ts("occurred_at").notNull().defaultNow(),
    supplierId: uuid("supplier_id").references(() => suppliers.id),
    total: money("total"),
    paid: money("paid"),
    note: text("note"),
    status: docStatus("status").notNull().default("completed"),
    createdBy: userRef("created_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    voidedAt: ts("voided_at"),
    voidedBy: userRef("voided_by"),
    voidReason: text("void_reason"),
  },
  (t) => [
    uniqueIndex("purchases_number_uq").on(t.storeId, t.number),
    index("purchases_store_date_idx").on(t.storeId, t.occurredAt),
    check("purchases_amounts_valid", sql`${t.total} >= 0 and ${t.paid} >= 0 and ${t.paid} <= ${t.total}`),
  ],
);

export const purchaseItems = pgTable(
  "purchase_items",
  {
    id: id(),
    storeId: storeRef(),
    purchaseId: uuid("purchase_id")
      .notNull()
      .references(() => purchases.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    productName: text("product_name").notNull(),
    unitName: text("unit_name").notNull(),
    unitFactor: integer("unit_factor").notNull(),
    qty: integer("qty").notNull(),
    baseQty: integer("base_qty").notNull(),
    unitCost: money("unit_cost"),
    subtotal: money("subtotal"),
  },
  (t) => [
    index("purchase_items_purchase_idx").on(t.purchaseId),
    check("purchase_items_qty_positive", sql`${t.qty} > 0 and ${t.baseQty} > 0`),
  ],
);

// ───────────────────────────── Receivables & payables ─────────────────────────────

export const receivables = pgTable(
  "receivables",
  {
    id: id(),
    storeId: storeRef(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id),
    saleId: uuid("sale_id").references(() => sales.id),
    amount: money("amount"),
    occurredAt: ts("occurred_at").notNull().defaultNow(),
    dueDate: date("due_date", { mode: "string" }),
    note: text("note"),
    createdBy: userRef("created_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    voidedAt: ts("voided_at"),
    voidedBy: userRef("voided_by"),
    voidReason: text("void_reason"),
  },
  (t) => [
    index("receivables_store_due_idx").on(t.storeId, t.dueDate),
    index("receivables_customer_idx").on(t.storeId, t.customerId),
    check("receivables_amount_positive", sql`${t.amount} > 0`),
  ],
);

export const receivablePayments = pgTable(
  "receivable_payments",
  {
    id: id(),
    storeId: storeRef(),
    receivableId: uuid("receivable_id")
      .notNull()
      .references(() => receivables.id, { onDelete: "cascade" }),
    amount: money("amount"),
    method: paymentMethod("method").notNull(),
    occurredAt: ts("occurred_at").notNull().defaultNow(),
    note: text("note"),
    createdBy: userRef("created_by"),
    createdAt: createdAt(),
    voidedAt: ts("voided_at"),
    voidedBy: userRef("voided_by"),
    voidReason: text("void_reason"),
  },
  (t) => [
    index("receivable_payments_parent_idx").on(t.receivableId),
    check("receivable_payments_amount_positive", sql`${t.amount} > 0`),
  ],
);

export const payables = pgTable(
  "payables",
  {
    id: id(),
    storeId: storeRef(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliers.id),
    purchaseId: uuid("purchase_id").references(() => purchases.id),
    amount: money("amount"),
    occurredAt: ts("occurred_at").notNull().defaultNow(),
    dueDate: date("due_date", { mode: "string" }),
    note: text("note"),
    createdBy: userRef("created_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    voidedAt: ts("voided_at"),
    voidedBy: userRef("voided_by"),
    voidReason: text("void_reason"),
  },
  (t) => [
    index("payables_store_due_idx").on(t.storeId, t.dueDate),
    index("payables_supplier_idx").on(t.storeId, t.supplierId),
    check("payables_amount_positive", sql`${t.amount} > 0`),
  ],
);

export const payablePayments = pgTable(
  "payable_payments",
  {
    id: id(),
    storeId: storeRef(),
    payableId: uuid("payable_id")
      .notNull()
      .references(() => payables.id, { onDelete: "cascade" }),
    amount: money("amount"),
    method: paymentMethod("method").notNull(),
    occurredAt: ts("occurred_at").notNull().defaultNow(),
    note: text("note"),
    createdBy: userRef("created_by"),
    createdAt: createdAt(),
    voidedAt: ts("voided_at"),
    voidedBy: userRef("voided_by"),
    voidReason: text("void_reason"),
  },
  (t) => [
    index("payable_payments_parent_idx").on(t.payableId),
    check("payable_payments_amount_positive", sql`${t.amount} > 0`),
  ],
);

// ───────────────────────────── Cash book ─────────────────────────────

export const cashCategories = pgTable(
  "cash_categories",
  {
    id: id(),
    storeId: storeRef(),
    direction: cashDirection("direction").notNull(),
    name: text("name").notNull(),
    // Set for categories the system posts to automatically; those cannot be
    // picked in manual forms, renamed or deleted.
    systemKey: text("system_key"),
    countsAsRevenue: boolean("counts_as_revenue").notNull().default(false),
    isOperating: boolean("is_operating").notNull().default(false),
    createdAt: createdAt(),
    deletedAt: ts("deleted_at"),
    deletedBy: userRef("deleted_by"),
  },
  (t) => [
    uniqueIndex("cash_categories_name_uq")
      .on(t.storeId, t.direction, sql`lower(${t.name})`)
      .where(sql`${t.deletedAt} is null`),
    uniqueIndex("cash_categories_system_uq")
      .on(t.storeId, t.systemKey)
      .where(sql`${t.systemKey} is not null`),
  ],
);

/**
 * The single source of truth for money that actually moved. Every rupiah
 * received or paid is exactly one row here; balances are always SUMs.
 */
export const cashEntries = pgTable(
  "cash_entries",
  {
    id: id(),
    storeId: storeRef(),
    direction: cashDirection("direction").notNull(),
    amount: money("amount"),
    method: paymentMethod("method").notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => cashCategories.id),
    occurredAt: ts("occurred_at").notNull().defaultNow(),
    description: text("description"),
    sourceType: cashSource("source_type").notNull().default("manual"),
    sourceId: uuid("source_id"),
    createdBy: userRef("created_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts("deleted_at"),
    deletedBy: userRef("deleted_by"),
    voidedAt: ts("voided_at"),
    voidedBy: userRef("voided_by"),
  },
  (t) => [
    check("cash_entries_amount_positive", sql`${t.amount} > 0`),
    index("cash_entries_store_date_idx").on(t.storeId, t.occurredAt),
    index("cash_entries_source_idx").on(t.sourceType, t.sourceId),
  ],
);

// ───────────────────────────── Audit ─────────────────────────────

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: id(),
    storeId: storeRef(),
    userId: userRef("user_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id"),
    entityLabel: text("entity_label"),
    before: jsonb("before"),
    after: jsonb("after"),
    createdAt: createdAt(),
  },
  (t) => [
    index("activity_logs_store_idx").on(t.storeId, t.createdAt),
    index("activity_logs_entity_idx").on(t.storeId, t.entityType, t.entityId),
  ],
);
