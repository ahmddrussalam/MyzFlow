/**
 * Captures README screenshots from a running dev server with the demo store.
 *
 *   npm run dev            (in another terminal, with DEMO_LOGIN=true and the demo seeded)
 *   npm run screenshots
 *
 * Uses the Edge or Chrome already installed on the machine (playwright-core, no browser download).
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";

const BASE = process.env.SCREENSHOT_URL ?? "http://localhost:3000";
const OUT = path.join(process.cwd(), "docs", "screenshots");

async function launch(): Promise<Browser> {
  for (const channel of ["msedge", "chrome"]) {
    try {
      return await chromium.launch({ channel });
    } catch {
      // try the next installed browser
    }
  }
  throw new Error("Edge atau Chrome tidak ditemukan.");
}

async function demoLogin(page: Page) {
  await page.goto(`${BASE}/login`);
  await page.getByRole("button", { name: "Coba dengan akun demo" }).click();
  await page.waitForURL("**/dashboard");
}

async function shot(page: Page, url: string, file: string, opts: { fullPage?: boolean; before?: (p: Page) => Promise<void> } = {}) {
  await page.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
  await opts.before?.(page);
  await page.waitForTimeout(1200); // let charts finish animating
  await page.screenshot({ path: path.join(OUT, file), fullPage: opts.fullPage ?? false });
  console.log(`✓ ${file}`);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await launch();

  for (const theme of ["light", "dark"] as const) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: theme, locale: "id-ID" });
    await ctx.addInitScript((t) => localStorage.setItem("myzflow-theme", t), theme);
    const page = await ctx.newPage();
    await demoLogin(page);
    await shot(page, "/dashboard", `dashboard-${theme}.png`);
    if (theme === "light") {
      // Last full month reads better than the current, partial one.
      const now = new Date();
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      await shot(page, `/reports/monthly?period=custom&from=${ymd(first)}&to=${ymd(last)}`, "report-monthly.png");
      await shot(page, "/inventory/products", "products.png");
      const firstProduct = await page.locator('table a[href^="/inventory/products/"]').first().getAttribute("href");
      if (firstProduct) await shot(page, firstProduct, "product-detail.png");
      await shot(page, "/sales", "sales.png");
      await shot(page, "/receivables", "receivables.png");
      const firstSale = await page.goto(`${BASE}/sales`).then(() => page.locator('a[href^="/sales/"]:not([href="/sales/new"])').first().getAttribute("href"));
      if (firstSale) await shot(page, `${firstSale}/receipt`, "receipt.png");
    }
    await ctx.close();
  }

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light", locale: "id-ID" });
  await mobile.addInitScript(() => localStorage.setItem("myzflow-theme", "light"));
  const m = await mobile.newPage();
  await demoLogin(m);
  await shot(m, "/dashboard", "mobile-dashboard.png");
  await shot(m, "/sales/new", "mobile-cashier.png", {
    before: async (p) => {
      for (const name of ["Mie Goreng Instan", "Air Mineral 600ml", "Rokok Kretek Filter 16"]) {
        await p.getByRole("button", { name: new RegExp(name) }).first().click();
      }
      await p.getByRole("button", { name: "Lunas tunai" }).click();
      await p.evaluate(() => document.getElementById("checkout")?.scrollIntoView());
    },
  });
  await mobile.close();
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
