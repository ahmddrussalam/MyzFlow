/**
 * Lists every Indonesian text that the UI translates and reports the ones
 * missing from src/i18n/en.ts.
 *   npm run i18n:check            → prints missing keys (exit 1 if any)
 *   npm run i18n:check -- --json  → prints all keys as JSON
 */
import { readFileSync, globSync } from "node:fs";
import { en, enPatterns } from "../src/i18n/en";
import { guideIntro, guideSections } from "../src/lib/guide";

const keys = new Set<string>();
const add = (s: string) => {
  const v = s.trim();
  if (v && /[A-Za-zÀ-ÿ]/.test(v)) keys.add(v);
};
const unescape = (s: string) => JSON.parse(`"${s}"`) as string;

// 1. t("…") and <T>{"…"}</T> in components
for (const file of [...globSync("src/**/*.tsx"), ...globSync("src/**/*.ts")]) {
  if (file.includes("i18n")) continue;
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) add(unescape(m[1]));
  for (const m of src.matchAll(/\)\(\s*"((?:[^"\\]|\\.)*)"\s*\)/g)) add(unescape(m[1]));
  for (const m of src.matchAll(/<T>\{"((?:[^"\\]|\\.)*)"\}<\/T>/g)) add(unescape(m[1]));
  // every literal inside t( … ? "a" : "b" … ), including nested ternaries
  for (const m of src.matchAll(/\bt\(([^()]*\?[^()]*)[,)]/g)) {
    for (const lit of m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)) add(unescape(lit[1]));
  }
}

// 2. Label tables rendered through t()/<T>
const labelFiles = ["src/app/(app)/activity/page.tsx", "src/lib/labels.ts", "src/lib/units.ts", "src/server/services/trash.ts", "src/components/app-shell/nav.ts", "src/components/tour.tsx", "src/components/period-filter.tsx", "src/app/(app)/inventory/products/product-actions.tsx", "src/app/(app)/_debts/debt-pages.tsx", "src/app/(app)/reports/[kind]/page.tsx", "src/app/(auth)/layout.tsx", "src/app/(app)/about/page.tsx"];
for (const file of labelFiles) {
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(/(?:label|title|body|desc|short|listTab|search|empty|contactsEmpty|contactTab|contactCol|note):\s*"((?:[^"\\]|\\.)*)"/g)) add(unescape(m[1]));
  for (const m of src.matchAll(/^\s+(?:\w+):\s*"((?:[^"\\]|\\.)*)",?$/gm)) add(unescape(m[1]));
  for (const m of src.matchAll(/^\s+"((?:[^"\\]|\\.)*)",$/gm)) add(unescape(m[1]));
  for (const m of src.matchAll(/\["[^"]+", "((?:[^"\\]|\\.)*)"\]/g)) add(unescape(m[1]));
}

// 3. Guide content
add(guideIntro);
for (const s of guideSections) {
  [s.title, s.summary, s.tip ?? "", ...(s.points ?? []), ...(s.links ?? []).map((l) => l.label)].forEach(add);
  for (const st of s.steps ?? []) [st.title, st.body].forEach(add);
}

// 4. Server messages (AppError / zod): string literals in services
for (const file of globSync("src/server/**/*.ts")) {
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(/new AppError\(\s*"((?:[^"\\]|\\.)*)"/g)) add(unescape(m[1]));
  for (const m of src.matchAll(/(?:min|max|regex|refine|email|enum|uuid|int|number|object)\([^"]*"((?:[^"\\]|\\.)*)"/g)) add(unescape(m[1]));
  for (const m of src.matchAll(/\{\s*error:\s*"((?:[^"\\]|\\.)*)"/g)) add(unescape(m[1]));
  for (const m of src.matchAll(/(?:message|amount|email|name|categoryId|customerId|supplierId|payments|discount|occurredAt|currency|currentPassword|confirmPassword|sku|contactId):\s*"((?:[^"\\]|\\.)*)"/g)) add(unescape(m[1]));
}

// English enum values and identifiers that the label tables use as keys, plus unit names (store data).
const ignore = new Set(["MyzFlow", "IDR", "USD", "add", "all", "cash", "completed", "created", "customer", "decreased", "id", "in", "increased", "name", "number", "open", "opening", "out", "paid", "receivable", "restored", "sale", "table", "tabs", "update", "updated", "void", "voided", "Dialog"]);
const CODE_TOKEN = /(?:^|\s)(?:px|py|p|rounded|border|text|bg|shadow|absolute|rgb|dialog)[-(]/;
const looksLikeCode = (k: string) =>
  /^[a-z]*[_.:/][a-z_.:/-]*$/.test(k) || /^[a-z]+-[a-z-]+$/.test(k) || k.startsWith("/") || k.includes("${") || CODE_TOKEN.test(k) || k === "set null" || k === "dd/MM/yyyy";
const all = [...keys].filter((k) => !ignore.has(k) && !looksLikeCode(k)).sort();
if (process.argv.includes("--json")) {
  console.log(JSON.stringify(all, null, 1));
} else {
  const covered = (k: string) => k in en || enPatterns.some(([re]) => re.test(k));
  const missing = all.filter((k) => !covered(k));
  console.log(`${all.length} keys, ${all.length - missing.length} translated, ${missing.length} missing`);
  for (const k of missing) console.log("  " + JSON.stringify(k));
  if (missing.length) process.exit(1);
}
