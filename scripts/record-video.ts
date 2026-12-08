/**
 * Records the MyzFlow promo video against a running local app (npm run dev),
 * with burned-in subtitles, a visible cursor and title cards.
 *   npx tsx scripts/record-video.ts id     → catatan/video/myzflow-id.mp4 (+ .srt, narasi)
 *   npx tsx scripts/record-video.ts en     → catatan/video/myzflow-en.mp4 (+ .srt, narration)
 *   add --clean to leave subtitles out of the picture (the .srt is still written)
 *   add --footage to record clean screen footage for the Remotion edit in promo/
 *     (no cards, no subtitles; writes promo/public/footage/main.mp4 + promo/src/footage.json)
 * Needs Microsoft Edge and ffmpeg (FFMPEG env var or on PATH).
 */
import { chromium, type Locator, type Page } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, writeFileSync, existsSync, rmSync } from "node:fs";
import path from "node:path";

const lang = (process.argv[2] === "en" ? "en" : "id") as "id" | "en";
const clean = process.argv.includes("--clean");
const footage = process.argv.includes("--footage");
const PROMO = path.join(process.cwd(), "promo");
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = path.join(process.cwd(), "catatan", "video");
const FFMPEG = findFfmpeg();

/** FFMPEG env → ffmpeg on PATH → the winget install folder (winget's PATH change only reaches new terminals). */
function findFfmpeg(): string {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch {}
  const local = process.env.LOCALAPPDATA ?? "";
  const candidates = [path.join(local, "Microsoft", "WinGet", "Links", "ffmpeg.exe")];
  const pkgs = path.join(local, "Microsoft", "WinGet", "Packages");
  if (existsSync(pkgs)) {
    for (const dir of readdirSync(pkgs).filter((d) => d.startsWith("Gyan.FFmpeg"))) {
      for (const sub of readdirSync(path.join(pkgs, dir))) candidates.push(path.join(pkgs, dir, sub, "bin", "ffmpeg.exe"));
    }
  }
  return candidates.find((c) => existsSync(c)) ?? "ffmpeg";
}
const VIEW = footage ? { width: 1600, height: 900 } : { width: 1280, height: 720 };
/** Scenes that are pure motion graphics in the Remotion edit, so they are not recorded as footage. */
const CARD_SCENES = new Set(["hook", "intro", "mobile", "cta"]);

// ── Script ────────────────────────────────────────────────────────────────
// `say` is what the voice-over reads (for TTS), `sub` what the subtitle shows.
type Line = { say: string; sub?: string };
const S: Record<string, { id: Line; en: Line }> = {
  hook: {
    id: { say: "Jualan rame, tapi catatan masih berantakan? Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak jelas." },
    en: { say: "Your shop is busy, but your books are a mess? Stock never adds up, customer tabs get forgotten, and profit is a guess." },
  },
  intro: {
    id: { say: "Kenalin, MyzFlow. Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi." },
    en: { say: "Meet MyzFlow. Your till, your stock and your shop's money, all in one app." },
  },
  demo: {
    id: { say: "Mau coba? Cukup satu klik pakai akun demo, tanpa perlu daftar." },
    en: { say: "Want to try it? One click on the demo account, no sign-up needed." },
  },
  tour: {
    id: { say: "Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja." },
    en: { say: "On your first visit, a short tour shows you around. Skip it any time." },
  },
  dashboard: {
    id: { say: "Dashboard menunjukkan saldo kas, penjualan, piutang, dan barang yang hampir habis, dalam sekali lihat." },
    en: { say: "The dashboard shows your cash, sales, money owed to you and low stock, at a glance." },
  },
  cashier: {
    id: { say: "Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, QRIS, atau campuran. Kembalian dihitung otomatis." },
    en: { say: "At the till, search for a product, pick the unit and take payment: cash, QR, or both. Change is worked out for you." },
  },
  saved: {
    id: { say: "Begitu disimpan, stok dan kas langsung ter-update. Struknya siap dicetak atau disimpan jadi PDF." },
    en: { say: "Hit save, and stock and cash update instantly. The receipt is ready to print or save as a PDF." },
  },
  stock: {
    id: { say: "Satu barang bisa dijual per butir, per kilo, atau per tray. Stok tetap akurat sampai satuan terkecil, lengkap dengan riwayatnya." },
    en: { say: "Sell one product by the piece, the kilo or the tray. Stock stays exact down to the smallest unit, with a full history." },
  },
  debts: {
    id: { say: "Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, tanpa ada yang terlewat." },
    en: { say: "Sales on credit become receivables automatically. Record part payments or settle in full, and nothing slips through." },
  },
  reports: {
    id: { say: "Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Bisa diekspor ke Excel." },
    en: { say: "Daily to yearly reports: revenue, gross profit, net profit and cash flow. Export to Excel in one click." },
  },
  extras: {
    id: { say: "Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta mata uang Rupiah atau Dolar." },
    en: { say: "There's a dark mode, two languages, English and Indonesian, and you can work in dollars or rupiah." },
  },
  mobile: {
    id: { say: "Jalan di laptop maupun HP, tanpa perlu instal apa pun." },
    en: { say: "It runs on a laptop or a phone, with nothing to install." },
  },
  cta: {
    id: { say: "MyzFlow. Toko rapi, untung jelas. Coba sekarang di myzflow titik vercel titik app.", sub: "MyzFlow. Toko rapi, untung jelas. Coba sekarang di myzflow.vercel.app" },
    en: { say: "MyzFlow. A tidy shop, a clear profit. Try it now at myzflow dot vercel dot app.", sub: "MyzFlow. A tidy shop, a clear profit. Try it now at myzflow.vercel.app" },
  },
};
const cards = {
  hook: { id: ["Jualan rame, catatan berantakan?", "Stok selisih · Bon lupa dicatat · Untung nggak jelas"], en: ["Busy shop, messy books?", "Stock that doesn't add up · Forgotten tabs · Profit is a guess"] },
  intro: { id: ["MyzFlow", "Kasir, stok & keuangan toko dalam satu aplikasi"], en: ["MyzFlow", "Till, stock & shop finances in one app"] },
  mobile: { id: ["Laptop & HP", "Tanpa instal apa pun"], en: ["Laptop & phone", "Nothing to install"] },
  cta: { id: ["MyzFlow", "Toko rapi, untung jelas.", "myzflow.vercel.app", "Coba akun demo, gratis"], en: ["MyzFlow", "A tidy shop, a clear profit.", "myzflow.vercel.app", "Try the demo account, free"] },
};
const L = {
  id: { demo: /Coba dengan akun demo/, skip: "Lewati tur", search: "Cari barang", unit: "Satuan", cash: "Lunas tunai", save: /Simpan penjualan/, receipt: /Cetak struk/ },
  en: { demo: /Try the demo account/, skip: "Skip tour", search: "Search products", unit: "Unit", cash: "Paid in cash", save: /Save sale/, receipt: /Print receipt/ },
}[lang];
const CHARS_PER_SEC = lang === "id" ? 14 : 15;

// ── Overlay injected into every page: subtitles, title card, cursor ────────
function overlay() {
  const css = `
  #vid-cap{position:fixed;left:50%;bottom:44px;transform:translateX(-50%);z-index:2147483646;max-width:1000px;width:max-content;
    padding:10px 20px;border-radius:12px;background:rgba(10,20,25,.84);color:#fff;font:600 23px/1.38 Inter,"Segoe UI",system-ui,sans-serif;
    text-align:center;letter-spacing:.1px;box-shadow:0 8px 30px rgba(0,0,0,.25);transition:opacity .25s;pointer-events:none}
  #vid-cap.hide{opacity:0}
  #vid-card{position:fixed;inset:0;z-index:2147483645;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;
    background:radial-gradient(1200px 700px at 30% 20%,#14b8a6 0%,#0f766e 45%,#073b36 100%);color:#fff;text-align:center;
    font-family:Inter,"Segoe UI",system-ui,sans-serif;opacity:0;transition:opacity .5s;pointer-events:none;padding:40px}
  #vid-card.show{opacity:1}
  #vid-card .logo{width:86px;height:86px;border-radius:22px;background:#fff;color:#0f766e;display:grid;place-items:center;font:800 46px/1 Inter,system-ui;box-shadow:0 10px 40px rgba(0,0,0,.25)}
  #vid-card h1{font-size:60px;font-weight:800;margin:0;letter-spacing:-1.2px;line-height:1.1}
  #vid-card p{font-size:26px;margin:0;opacity:.92;max-width:900px}
  #vid-card .url{margin-top:10px;font-size:30px;font-weight:700;background:#fff;color:#0f766e;padding:10px 26px;border-radius:999px}
  #vid-card .phones{display:flex;gap:28px;margin-top:8px}
  #vid-card .phones img{height:420px;border-radius:26px;border:6px solid #0b1f1d;box-shadow:0 20px 50px rgba(0,0,0,.35);background:#fff}
  #vid-cur{position:fixed;left:0;top:0;z-index:2147483647;width:26px;height:26px;pointer-events:none;transform:translate(-100px,-100px);transition:transform .02s linear}
  .vid-ripple{position:fixed;z-index:2147483646;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:3px solid #14b8a6;pointer-events:none;animation:vidr .5s ease-out forwards}
  @keyframes vidr{to{transform:scale(3.2);opacity:0}}`;
  const mount = () => {
    if (document.getElementById("vid-cap")) return;
    const st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);
    const cap = document.createElement("div");
    cap.id = "vid-cap";
    cap.className = "hide";
    const card = document.createElement("div");
    card.id = "vid-card";
    const cur = document.createElement("div");
    cur.id = "vid-cur";
    cur.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 11.5-6.6.9 3.9 7.4-2.9 1.5-3.9-7.5L4 20z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.append(card, cap, cur);
    const pos = JSON.parse(sessionStorage.getItem("vid-pos") ?? "null");
    if (pos) cur.style.transform = `translate(${pos[0] - 4}px,${pos[1] - 2}px)`;
    document.addEventListener("mousemove", (e) => {
      cur.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 2}px)`;
      sessionStorage.setItem("vid-pos", JSON.stringify([e.clientX, e.clientY]));
    }, true);
    document.addEventListener("mousedown", (e) => {
      const r = document.createElement("div");
      r.className = "vid-ripple";
      r.style.left = e.clientX + "px";
      r.style.top = e.clientY + "px";
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 600);
    }, true);
    // Subtitles follow a schedule kept in sessionStorage, so they survive page loads.
    setInterval(() => {
      const s = JSON.parse(sessionStorage.getItem("vid-cap") ?? "null") as { start: number; chunks: Array<{ text: string; at: number }> } | null;
      const el = document.getElementById("vid-cap")!;
      if (!s || !s.chunks.length) return el.classList.add("hide");
      const t = Date.now() - s.start;
      let cur: string | null = null;
      for (const c of s.chunks) if (t >= c.at) cur = c.text;
      if (cur === null) el.classList.add("hide");
      else {
        if (el.textContent !== cur) el.textContent = cur;
        el.classList.remove("hide");
      }
    }, 50);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
}

// ── Helpers ────────────────────────────────────────────────────────────────
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let page: Page;

async function moveTo(loc: Locator) {
  await loc.scrollIntoViewIfNeeded();
  const b = (await loc.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 22 });
  await sleep(160);
}
async function click(loc: Locator) {
  await moveTo(loc);
  await loc.click();
  await sleep(250);
}
async function typeSlow(loc: Locator, text: string) {
  await click(loc);
  await loc.pressSequentially(text, { delay: 110 });
}
async function scroll(dy: number, steps = 6) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, dy / steps);
    await sleep(110);
  }
}
async function settle() {
  await page.waitForLoadState("networkidle").catch(() => {});
  await sleep(300);
}
async function card(lines: string[], images: string[] = []) {
  await page.evaluate(
    ([l, imgs]) => {
      const c = document.getElementById("vid-card")!;
      const [title, sub, url, note] = l as string[];
      const logo = title === "MyzFlow" ? '<div class="logo">M</div>' : "";
      c.innerHTML =
        logo +
        `<h1>${title}</h1>` +
        (sub ? `<p>${sub}</p>` : "") +
        ((imgs as string[]).length ? `<div class="phones">${(imgs as string[]).map((s) => `<img src="${s}">`).join("")}</div>` : "") +
        (url ? `<div class="url">${url}</div>` : "") +
        (note ? `<p style="font-size:20px;opacity:.8">${note}</p>` : "");
      c.classList.add("show");
    },
    [lines, images] as const,
  );
}
async function hideCard() {
  await page.evaluate(() => document.getElementById("vid-card")?.classList.remove("show"));
  await sleep(500);
}

/** Splits a narration line into subtitle chunks of at most ~70 characters. */
function chunk(text: string): string[] {
  const parts = text.split(/(?<=[.?!:])\s+/).map((s) => s.trim()).filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    if (p.length <= 72) out.push(p);
    else {
      // split long sentences at a comma near the middle
      const mid = p.length / 2;
      let best = -1;
      for (let i = p.indexOf(","); i !== -1; i = p.indexOf(",", i + 1)) if (best === -1 || Math.abs(i - mid) < Math.abs(best - mid)) best = i;
      if (best === -1) out.push(p);
      else out.push(p.slice(0, best + 1).trim(), p.slice(best + 1).trim());
    }
  }
  return out;
}

type Cue = { start: number; end: number; text: string };
const cues: Cue[] = [];
const scenes: Array<{ key: string; start: number; end: number; say: string }> = [];

async function scene(key: keyof typeof S, run: () => Promise<void>) {
  if (footage && CARD_SCENES.has(key)) return;
  const line = S[key][lang];
  const chunks = chunk(line.sub ?? line.say);
  const lead = 250;
  let at = lead;
  const timed = chunks.map((text) => {
    const c = { text, at };
    at += Math.max(1400, (text.length / CHARS_PER_SEC) * 1000);
    return c;
  });
  const start = Date.now();
  if (!clean && !footage) await page.evaluate((s) => sessionStorage.setItem("vid-cap", JSON.stringify(s)), { start, chunks: timed });
  await run();
  // Footage only needs the action plus a short hold; the edit sets the real length from the voice-over.
  const minEnd = footage ? Date.now() + 700 : start + at + 500;
  if (Date.now() < minEnd) await sleep(minEnd - Date.now());
  const end = Date.now();
  timed.forEach((c, i) => cues.push({ start: start + c.at, end: i + 1 < timed.length ? start + timed[i + 1].at : end - 120, text: c.text }));
  scenes.push({ key, start, end, say: line.say });
  console.log(`  ${key.padEnd(10)} ${((end - start) / 1000).toFixed(1)}s`);
}

// ── Main ───────────────────────────────────────────────────────────────────
async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "msedge" });
  const cookie = [{ name: "myzflow_locale", value: lang, url: BASE }];
  const doneTour = () => localStorage.setItem("myzflow-tour", JSON.stringify({ status: "done" }));

  // 1. Warm up the dev server and take the phone screenshots for the mobile card.
  console.log("warming up…");
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light" });
  await phone.addCookies(cookie);
  await phone.addInitScript(doneTour);
  const pp = await phone.newPage();
  await pp.goto(BASE + "/login");
  await pp.getByRole("button", { name: L.demo }).click();
  await pp.waitForURL(/dashboard/, { timeout: 90_000 });
  const shots: string[] = [];
  for (const p of ["/dashboard", "/sales/new", "/inventory/products", "/reports/monthly", "/receivables"]) {
    await pp.goto(BASE + p, { waitUntil: "networkidle" });
    if (p === "/dashboard" || p === "/sales/new") {
      await sleep(800);
      const png = await pp.screenshot();
      shots.push("data:image/png;base64," + png.toString("base64"));
      if (footage) writeFileSync(path.join(PROMO, "public", `phone-${shots.length}.png`), png);
    }
  }
  await phone.close();

  // 2. Record.
  console.log(`recording (${lang})…`);
  const tmpDir = path.join(OUT, "_raw");
  rmSync(tmpDir, { recursive: true, force: true });
  const ctx = await browser.newContext({
    viewport: VIEW,
    colorScheme: "light",
    // The screencast is captured at viewport size; ffmpeg upscales it to 1080p below.
    recordVideo: { dir: tmpDir, size: VIEW },
  });
  await ctx.addCookies(cookie);
  // tsx/esbuild may wrap functions in a __name() helper that does not exist in the page.
  await ctx.addInitScript({ content: `window.__name = window.__name || ((f) => f); (${overlay.toString()})();` });
  page = await ctx.newPage();
  const t0 = Date.now();
  await page.goto(BASE + "/login");
  await settle();
  await page.mouse.move(900, 600);

  await scene("hook", async () => {
    await card(cards.hook[lang]);
    await sleep(600);
  });
  await scene("intro", async () => {
    await card(cards.intro[lang]);
  });
  await scene("demo", async () => {
    await hideCard();
    await sleep(500);
    await click(page.getByRole("button", { name: L.demo }));
    await page.waitForURL(/dashboard/, { timeout: 60_000 });
    await settle();
  });
  await scene("tour", async () => {
    const skip = page.getByRole("button", { name: L.skip });
    await skip.waitFor({ timeout: 15_000 });
    await sleep(2500);
    await click(skip);
    await sleep(400);
  });
  await scene("dashboard", async () => {
    await page.mouse.move(760, 420, { steps: 20 });
    await sleep(600);
    await scroll(420);
    await sleep(900);
    await scroll(-420);
  });
  await scene("cashier", async () => {
    await click(page.getByRole("link", { name: lang === "id" ? "Penjualan baru" : "New sale" }).first());
    await page.waitForURL(/sales\/new/);
    await settle();
    const search = page.getByRole("textbox", { name: L.search }).first();
    await typeSlow(search, lang === "id" ? "mie" : "mie");
    await sleep(300);
    await click(page.getByRole("button", { name: /Mie Goreng Instan/ }).first());
    await click(page.getByRole("button", { name: /Mie Goreng Instan/ }).first());
    await search.fill("");
    await typeSlow(search, "telur");
    await click(page.getByRole("button", { name: /Telur Ayam/ }).first());
    const units = page.locator(`select[aria-label="${L.unit}"]:visible`);
    const unit = units.last();
    await moveTo(unit);
    await unit.selectOption("tray");
    await sleep(500);
    await click(page.getByRole("button", { name: L.cash }).first());
  });
  await scene("saved", async () => {
    await click(page.getByRole("button", { name: L.save }).first());
    await page.waitForURL(/\/sales\/[0-9a-f-]{36}$/, { timeout: 30_000 });
    await settle();
    await sleep(900);
    await click(page.getByRole("link", { name: L.receipt }).first());
    await page.waitForURL(/receipt/);
    await settle();
  });
  await scene("stock", async () => {
    await page.goto(BASE + "/inventory/products");
    await settle();
    const find = page.getByPlaceholder(lang === "id" ? "Cari nama atau kode barang…" : /Search/).first();
    await typeSlow(find, "telur");
    await page.keyboard.press("Enter");
    await page.waitForURL(/q=telur/);
    await settle();
    await click(page.locator('a[href^="/inventory/products/"][href*="-"]:visible').first());
    await page.waitForURL(/inventory\/products\/[0-9a-f-]{36}$/);
    await settle();
    await sleep(700);
    await scroll(380);
  });
  await scene("debts", async () => {
    await page.goto(BASE + "/receivables");
    await settle();
    await sleep(800);
    const row = page.locator('a[href^="/receivables/"][href*="-"]:visible').nth(1);
    await click(row);
    await page.waitForURL(/receivables\/[0-9a-f-]{36}$/);
    await settle();
  });
  await scene("reports", async () => {
    await page.goto(BASE + "/reports/monthly");
    await settle();
    await page.mouse.move(800, 400, { steps: 15 });
    await sleep(600);
    await scroll(500, 8);
    await sleep(600);
    await scroll(400, 6);
  });
  await scene("extras", async () => {
    await page.goto(BASE + "/dashboard");
    await settle();
    await click(page.locator('[data-tour="theme"] button:visible').first());
    await sleep(1400);
    const other = lang === "id" ? "English" : "Bahasa Indonesia";
    const back = lang === "id" ? "Bahasa Indonesia" : "English";
    await click(page.locator(`[role="radiogroup"] button[title="${other}"]:visible`).first());
    await settle();
    // Linger on the other language so it is clearly visible, pointing at a few translated labels.
    await sleep(900);
    await page.mouse.move(420, 200, { steps: 18 });
    await sleep(700);
    await page.mouse.move(700, 300, { steps: 18 });
    await sleep(1200);
    await click(page.locator(`[role="radiogroup"] button[title="${back}"]:visible`).first());
    await settle();
  });
  await scene("mobile", async () => {
    await card(cards.mobile[lang], shots);
  });
  await scene("cta", async () => {
    await card(cards.cta[lang]);
    await sleep(1500);
  });
  await page.evaluate(() => sessionStorage.removeItem("vid-cap"));
  await sleep(600);
  const video = page.video()!;
  await ctx.close();
  const raw = await video.path();
  await browser.close();

  if (footage) {
    // Keep the native 1600×900 frames; Remotion scales and zooms them.
    const first = scenes[0].start, last = scenes.at(-1)!.end;
    const out = path.join(PROMO, "public", "footage", "main.mp4");
    mkdirSync(path.dirname(out), { recursive: true });
    execFileSync(FFMPEG, ["-y", "-ss", ((first - t0) / 1000).toFixed(3), "-i", raw, "-t", ((last - first) / 1000).toFixed(3), "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-g", "15", "-an", out], { stdio: "ignore" });
    rmSync(tmpDir, { recursive: true, force: true });
    const json = { width: VIEW.width, height: VIEW.height, scenes: scenes.map((sc) => ({ key: sc.key, start: +((sc.start - first) / 1000).toFixed(3), end: +((sc.end - first) / 1000).toFixed(3) })) };
    writeFileSync(path.join(PROMO, "src", "footage.json"), JSON.stringify(json, null, 2));
    console.log(`✓ promo/public/footage/main.mp4 (${((last - first) / 1000).toFixed(1)} s, ${scenes.length} scenes)`);
    return;
  }

  // 3. Encode: trim the warm-up before the first scene, 30 fps H.264.
  const base = `myzflow-${lang}${clean ? "-clean" : ""}`;
  const offset = (scenes[0].start - t0) / 1000;
  const mp4 = path.join(OUT, `${base}.mp4`);
  execFileSync(FFMPEG, ["-y", "-ss", offset.toFixed(2), "-i", raw, "-vf", "fps=30,scale=1920:1080:flags=lanczos,unsharp=5:5:0.6,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-movflags", "+faststart", mp4], { stdio: "ignore" });
  rmSync(tmpDir, { recursive: true, force: true });

  // 4. Subtitles and voice-over script, timed to the trimmed video.
  const z = scenes[0].start;
  const ts = (ms: number) => {
    const t = Math.max(0, ms - z);
    const h = Math.floor(t / 3_600_000), m = Math.floor(t / 60_000) % 60, s = Math.floor(t / 1000) % 60, f = Math.floor(t % 1000);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(f).padStart(3, "0")}`;
  };
  const mmss = (ms: number) => {
    const t = Math.max(0, ms - z) / 1000;
    return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
  };
  writeFileSync(path.join(OUT, `myzflow-${lang}.srt`), cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join("\n"));
  const total = (scenes.at(-1)!.end - z) / 1000;
  const head =
    lang === "id"
      ? `# Narasi video MyzFlow (Bahasa Indonesia)\n\nDurasi video: ${total.toFixed(1)} detik. Tempel tiap baris ke web TTS, lalu taruh audionya di detik yang tertulis.\nKalau suaranya lebih panjang dari jatah waktunya, percepat sedikit (1.05–1.1x) atau potong jeda.\n\n`
      : `# MyzFlow video narration (English)\n\nVideo length: ${total.toFixed(1)} s. Paste each line into a TTS tool, then place the audio at the time shown.\nIf a clip runs longer than its slot, speed it up slightly (1.05–1.1x) or trim pauses.\n\n`;
  const body = scenes.map((s, i) => `${i + 1}. [${mmss(s.start)} – ${mmss(s.end)}] (${((s.end - s.start) / 1000).toFixed(1)} s)\n${s.say}\n`).join("\n");
  const plain = scenes.map((s) => s.say).join("\n\n");
  writeFileSync(path.join(OUT, lang === "id" ? "narasi-id.md" : "narration-en.md"), head + body + (lang === "id" ? "\n---\n\n## Teks utuh (sekali tempel)\n\n" : "\n---\n\n## Full text (paste in one go)\n\n") + plain + "\n");
  console.log(`✓ ${path.relative(process.cwd(), mp4)} (${total.toFixed(1)} s)`);
  if (!existsSync(mp4)) throw new Error("encode failed");
}

/** Checks the things that are easy to forget, with a plain-language fix for each. */
async function preflight() {
  try {
    await fetch(BASE + "/login");
  } catch {
    throw new Error(`Aplikasi belum jalan di ${BASE}. Jalankan dulu "npm run dev" di terminal lain, lalu ulangi.`);
  }
  try {
    execFileSync(FFMPEG, ["-version"], { stdio: "ignore" });
  } catch {
    throw new Error(`ffmpeg tidak ditemukan. Pasang dengan "winget install Gyan.FFmpeg", buka terminal baru, lalu ulangi (atau isi env FFMPEG dengan path ffmpeg.exe).`);
  }
}

preflight()
  .then(main)
  .catch((e: Error) => {
    if (/ffmpeg binary|npx playwright install ffmpeg/.test(e.message)) {
      console.error('\nPerekam video Playwright belum terpasang. Jalankan sekali:\n\n  npx playwright install ffmpeg\n\nlalu ulangi perintah ini.\n');
    } else console.error("\n" + (e.message ?? e) + "\n");
    process.exitCode = 1;
  });
