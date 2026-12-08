# MyzFlow User Guide

> Generated from `src/lib/guide.ts` (`npm run docs:guide`). The interactive version is under **Guide** in the app. Versi Bahasa Indonesia: [PANDUAN.md](PANDUAN.md).

MyzFlow helps you record sales, stock, money in and out, customer credit and supplier debts, and see profit & loss reports. This guide follows the order of daily use: from setting up products to reading reports.

**Try it:** [myzflow.vercel.app](https://myzflow.vercel.app) → **Try the demo account**.

## Contents

1. [Quick start (5 minutes)](#mulai-cepat)
2. [Products, units & stock](#barang)
3. [Cashier: recording sales](#kasir)
4. [Buying stock from suppliers](#pembelian)
5. [Income & expenses](#kas)
6. [Receivables (credit) & supplier payables](#piutang-utang)
7. [Reports & financial terms](#laporan)
8. [Dashboard](#dashboard)
9. [Trash & activity log](#sampah-aktivitas)
10. [Settings, account & data](#pengaturan)
11. [Install on your phone like an app](#install-hp)
12. [FAQ & troubleshooting](#faq)

<a id="mulai-cepat"></a>

## 1. Quick start (5 minutes)

_The first steps for a new store._

1. **Create an account.** Open **Sign up**, enter your name, store name, email and a password (at least 8 characters). One account = one store; no other store can see your data.
2. **Set up your store profile.** Go to **Settings → Store profile**: add your address and phone (shown on receipts). Under **Preferences**, choose the time zone and the receipt footer.
3. **Create product categories.** **Categories → Add category**, for example Snacks, Rice, Drinks, Soap & Detergent.
4. **Add products with opening stock.** **All Products → Add product**. Enter the cost price, sell price, unit and **Opening stock** (how many you have now).
5. **Record your first sale.** Press **New sale** (the green button at the top, or **Sell** on phones). Stock, cash and reports update immediately.

> 💡 Want to try before signing up? On the sign-in page, choose **Try the demo account**: a sample store with 60 days of transactions.

Open: [Settings](https://myzflow.vercel.app/settings) · [Categories](https://myzflow.vercel.app/inventory/categories) · [Add product](https://myzflow.vercel.app/inventory/products/new)

<a id="barang"></a>

## 2. Products, units & stock

_Managing products, multi-level units (pack/carton, 100 g/kg) and stock._

1. **Choose the base unit.** The **base unit** is the smallest unit you sell. Sold per pack → base unit **pack**. Rice sold per 100 g → base unit **100 g**. Stock is always counted in this unit, so there are never rounding errors.
2. **Add larger units.** Under **Larger units (optional)**, press **Add unit**. For example **carton** = 10 packs with its own price; **kg** = 10 × 100 g. The cashier and purchases can use these units and stock stays exact.
3. **Change stock with a reason.** On the product page, press **Adjust stock**: choose **Add**, **Remove** or **Set quantity** (stock count), then write a reason. Stock can't be typed in the edit form, so every change is logged.
4. **Watch your stock.** Set a **Minimum stock** per product. Products at or below it appear in **Low Stock**, zero stock in **Out of Stock**; both get a red count in the menu and an alert on the Dashboard.

- **Stock History** logs every change: stock before, change, after, type (sale, purchase, adjustment, void), reason and who did it.
- Out-of-stock products are **not** deleted; just restock them via Purchases or Adjust stock.
- The product code / SKU can be a barcode, so it can be searched or scanned at the cashier.

> 💡 For goods from suppliers, use **Purchases** (not Adjust stock) so the payment and any debt are recorded too.

Open: [All Products](https://myzflow.vercel.app/inventory/products) · [Low Stock](https://myzflow.vercel.app/inventory/low-stock) · [Stock History](https://myzflow.vercel.app/inventory/movements)

![Detail barang dan riwayat stok](screenshots/product-detail.png)

<a id="kasir"></a>

## 3. Cashier: recording sales

_Recording sales with discounts, mixed payments, change and credit._

1. **Pick products.** In **New sale**, type a product name or scan a barcode in the search box, then tap the product. Tap again to add more, or use − / +.
2. **Set unit, price and discount.** Change the unit (e.g. pack → carton) and the price follows. You can still edit the price. Add a **Discount** per line or an **Order discount** for the whole sale.
3. **Take payment.** Press **Paid in cash** or **Paid by QRIS** for full payment. For a **mixed payment**, press **Another method** (e.g. part cash, part QRIS).
4. **Automatic change.** If the customer pays more cash than the total, type the amount received; MyzFlow shows the **Change**. Only the sale total is recorded as income, not the change.
5. **Credit sales (unpaid / partly paid).** Press **Not paid (credit)** or enter a partial payment. The rest becomes a **receivable** automatically: pick a customer (or add one with the person icon) and set a due date if needed.
6. **Save and print the receipt.** Press **Save sale**. On the sale page, press **Print receipt**; it fits 58/80 mm thermal printers and can be saved as PDF.

- A sale is refused when stock is short; nothing is ever half-saved.
- **Correct**: to change items or payments. The original sale is voided and a replacement is created, so stock and cash adjust automatically.
- **Void**: cancels a sale (a reason is required). Stock is returned and the money no longer counts, but the sale stays visible as Voided.
- A credit sale with instalments can't be voided until those payments are voided.
- On phones, the green bar at the bottom shows the item count and total; tap **Pay ↓** to jump to payment.

Open: [New sale](https://myzflow.vercel.app/sales/new) · [Sales history](https://myzflow.vercel.app/sales)

<img src="screenshots/mobile-cashier.png" alt="Kasir di HP" width="300">

<img src="screenshots/receipt.png" alt="Struk" width="340">

<a id="pembelian"></a>

## 4. Buying stock from suppliers

_Restocking: stock in, money out and debt recorded together._

1. **Create a purchase.** **Purchases → New purchase**. Pick products, quantity, unit and cost per unit from the supplier invoice.
2. **Choose supplier and payment.** Enter what was paid. If not fully paid, the rest automatically becomes a **payable** to the supplier (a supplier is required) with a due date.
3. **Save.** Stock goes up, a **Stock purchase** expense is recorded for the paid part, and the product cost is updated (weighted average) for COGS.

- Don't record restocking again under Expenses; the **Stock purchase** category is locked so it's never counted twice.
- A purchase can be voided as long as the goods haven't been sold and the debt hasn't been partly paid.

Open: [New purchase](https://myzflow.vercel.app/purchases/new) · [Supplier](https://myzflow.vercel.app/payables/suppliers)

<a id="kas"></a>

## 5. Income & expenses

_The cash book: all money that actually came in and went out._

- Sales, credit payments, purchases and debt payments enter the cash book **automatically** (labelled *Automatic*). They can only be changed from their source transaction.
- Record other money yourself with **Add income** (e.g. owner capital, other income) or **Add expense** (electricity, water, internet, wages, transport, owner's drawings).
- The **cash balance** on the Dashboard = total money in − total money out, split by Cash, Transfer and QRIS. It is never typed in by hand.
- Deleted manual entries go to the **Trash** and can be restored.
- Add income/expense categories in **Settings → Cash categories**. Mark *Operating expense* for costs that reduce profit (electricity, wages), not for owner's drawings or loan repayments.

Open: [Income](https://myzflow.vercel.app/income) · [Expenses](https://myzflow.vercel.app/expenses) · [Cash categories](https://myzflow.vercel.app/settings#kategori-kas)

<a id="piutang-utang"></a>

## 6. Receivables (credit) & supplier payables

_Collecting customer credit and paying supplier bills, including instalments._

1. **See what's unpaid.** **Receivables** lists customer credit, **Payables** lists supplier bills. Filter **Overdue** for late ones; the menu also shows a red count for them.
2. **Record payment.** Open a record and press **Record payment**. Pay in full with **Pay in full**, or type an instalment. The money goes to Income (receivables) or Expenses (payables) automatically.
3. **Old credit from before MyzFlow.** Use **Record old receivable** / **Record old payable**. It only records the debt without changing cash or stock.

- A wrong payment can be voided (the ban icon in the payment history); the balance goes back up.
- The **Customers** / **Suppliers** tabs list contacts with their unpaid totals. Contacts with open balances can't be deleted.
- The Dashboard reminds you of bills due within 3 days or already overdue.

Open: [Receivables](https://myzflow.vercel.app/receivables) · [Payables](https://myzflow.vercel.app/payables)

![Daftar piutang](screenshots/receivables.png)

<a id="laporan"></a>

## 7. Reports & financial terms

_Reading daily, weekly, monthly, yearly or date-range reports._

- **Revenue**: total sales value (including sales still on credit). Revenue is **not** profit.
- **Cash in / cash out**: money actually received / paid in that period.
- **COGS (cost of goods sold)**: the cost of the goods sold, frozen at the moment of sale. Old reports don't change when cost prices rise.
- **Gross profit** = revenue − COGS.
- **Estimated net profit** = gross profit + other income − operating expenses. Owner capital isn't income; restocking isn't an expense.
- **Best sellers** and **slow movers** help decide what to stock more or less of.
- Choose the period at the top right (Today, This week, This month, This year or Date range). Press **CSV** to open in Excel, or **Print / PDF** to print or save a PDF.

Open: [Daily Report](https://myzflow.vercel.app/reports/daily) · [Monthly Report](https://myzflow.vercel.app/reports/monthly)

![Laporan bulanan](screenshots/report-monthly.png)

<a id="dashboard"></a>

## 8. Dashboard

_Your store at a glance._

- Top cards: cash balance, total sales, income, expenses. Second row: receivables, payables, products, low stock, out of stock. Tap a card to open its page.
- The income vs expenses chart and the daily sales chart follow the selected period.
- **Needs attention** shows low stock and bills that are due; **Recent activity** shows the latest changes.

Open: [Dashboard](https://myzflow.vercel.app/dashboard)

![Dashboard](screenshots/dashboard-light.png)

<a id="sampah-aktivitas"></a>

## 9. Trash & activity log

_Restoring deleted data and seeing the trail of every change._

- Deleted products, categories, customers, suppliers and manual income/expenses go to the **Trash**. Press **Restore** to bring them back.
- **Delete permanently** only works for data not used in transaction history, so old reports stay intact.
- Sales and purchases are never deleted but **voided**, so their trail remains.
- The **Activity Log** records who changed what and when, including the values before → after.

Open: [Trash](https://myzflow.vercel.app/trash) · [Activity Log](https://myzflow.vercel.app/activity)

<a id="pengaturan"></a>

## 10. Settings, account & data

_Store profile, preferences, account security, theme, backup and export._

- The **store profile** and **receipt footer** appear on receipts and printed reports.
- The **time zone** sets where each day begins in reports (a sale at 11:30 pm still lands on the right day).
- **Change password** signs you out of every other device. The demo account's email/password can't be changed.
- **Theme**: Light, Dark or Use device setting. The moon/sun button in the menu works any time too.
- **Full backup (JSON)** downloads all store data (without passwords). **CSV** exports are available for products, sales, income and expenses.

Open: [Settings](https://myzflow.vercel.app/settings)

<a id="install-hp"></a>

## 11. Install on your phone like an app

_Open MyzFlow from your home screen without typing the address._

- **Android (Chrome)**: open MyzFlow, tap the ⋮ menu → **Install app** / **Add to Home screen**.
- **iPhone (Safari)**: tap the Share icon → **Add to Home Screen**.
- Anything recorded on the phone shows up on the laptop right away (and vice versa) because it's stored on the same server. MyzFlow needs an internet connection.

<a id="faq"></a>

## 12. FAQ & troubleshooting

_Short answers to common issues._

- **"Not enough stock"** when selling: the recorded stock is lower than what you're selling. Count the real stock, then **Adjust stock → Set quantity**.
- **A category can't be deleted**: it still has products. Move or delete them first.
- **Cash balance differs from the drawer**: the balance separates Cash, Transfer and QRIS. Also check for small expenses not yet recorded.
- **Low gross profit despite high revenue**: normal for groceries; check COGS and make sure every cost price is right.
- **"Account not found"** when signing in: the email isn't registered. Press **Sign up now**.
- **Too many sign-in attempts**: wait 15 minutes, then try again.
- **Forgot password**: email reset isn't available in this version yet.
- **The first page feels slow**: the server may be "waking up" after a quiet period (1–3 seconds). The green bar at the top means the page is loading.

---

© 2026 m7ynzla · MyzFlow
