/**
 * Writes docs/PANDUAN.md (Indonesian) and docs/GUIDE.md (English) from src/lib/guide.ts, the same source as the in-app
 * /panduan page, so the two never drift apart.
 *   npm run docs:guide
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { guideIntro, guideSections } from "../src/lib/guide";
import { makeT, type Locale } from "../src/i18n/translate";

const LIVE = "https://myzflow.vercel.app";

/** Screenshots shown under a section in the Markdown version. */
const shots: Record<string, Array<{ file: string; alt: string; width?: number }>> = {
  barang: [{ file: "product-detail.png", alt: "Detail barang dan riwayat stok" }],
  kasir: [
    { file: "mobile-cashier.png", alt: "Kasir di HP", width: 300 },
    { file: "receipt.png", alt: "Struk", width: 340 },
  ],
  "piutang-utang": [{ file: "receivables.png", alt: "Daftar piutang" }],
  laporan: [{ file: "report-monthly.png", alt: "Laporan bulanan" }],
  dashboard: [{ file: "dashboard-light.png", alt: "Dashboard" }],
};

function build(locale: Locale, fileName: string) {
  const t = makeT(locale);
  const en = locale === "en";
  const lines: string[] = [
    en ? "# MyzFlow User Guide" : "# Panduan Penggunaan MyzFlow",
    "",
    en
      ? "> Generated from `src/lib/guide.ts` (`npm run docs:guide`). The interactive version is under **Guide** in the app. Versi Bahasa Indonesia: [PANDUAN.md](PANDUAN.md)."
      : "> Dokumen ini dibuat otomatis dari `src/lib/guide.ts` (`npm run docs:guide`). Versi interaktifnya ada di menu **Panduan** di dalam aplikasi. English version: [GUIDE.md](GUIDE.md).",
    "",
    t(guideIntro),
    "",
    en
      ? `**Try it:** [${LIVE.replace("https://", "")}](${LIVE}) → **Try the demo account**.`
      : `**Coba langsung:** [${LIVE.replace("https://", "")}](${LIVE}) → **Coba dengan akun demo**.`,
    "",
    en ? "## Contents" : "## Daftar isi",
    "",
    ...guideSections.map((s, i) => `${i + 1}. [${t(s.title)}](#${s.id})`),
    "",
  ];
  guideSections.forEach((s, i) => {
    lines.push(`<a id="${s.id}"></a>`, "", `## ${i + 1}. ${t(s.title)}`, "", `_${t(s.summary)}_`, "");
    s.steps?.forEach((step, j) => lines.push(`${j + 1}. **${t(step.title)}.** ${t(step.body)}`));
    if (s.steps) lines.push("");
    s.points?.forEach((p) => lines.push(`- ${t(p)}`));
    if (s.points) lines.push("");
    if (s.tip) lines.push(`> 💡 ${t(s.tip)}`, "");
    if (s.links?.length) lines.push(`${en ? "Open" : "Buka"}: ${s.links.map((l) => `[${t(l.label)}](${LIVE}${l.href})`).join(" · ")}`, "");
    for (const shot of shots[s.id] ?? []) {
      lines.push(
        shot.width
          ? `<img src="screenshots/${shot.file}" alt="${shot.alt}" width="${shot.width}">`
          : `![${shot.alt}](screenshots/${shot.file})`,
        "",
      );
    }
  });
  lines.push("---", "", "© 2026 m7ynzla · MyzFlow", "");
  const out = path.join(process.cwd(), "docs", fileName);
  writeFileSync(out, lines.join(String.fromCharCode(10)));
  console.log(`✓ ${path.relative(process.cwd(), out)} (${guideSections.length} ${en ? "sections" : "bagian"})`);
}

build("id", "PANDUAN.md");
build("en", "GUIDE.md");
