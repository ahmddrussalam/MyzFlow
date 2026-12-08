/**
 * Writes docs/PANDUAN.md from src/lib/guide.ts, the same source as the in-app
 * /panduan page, so the two never drift apart.
 *   npm run docs:guide
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { guideIntro, guideSections } from "../src/lib/guide";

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

const lines: string[] = [
  "# Panduan Penggunaan MyzFlow",
  "",
  "> Dokumen ini dibuat otomatis dari `src/lib/guide.ts` (`npm run docs:guide`). Versi interaktifnya ada di menu **Panduan** di dalam aplikasi.",
  "",
  guideIntro,
  "",
  `**Coba langsung:** [${LIVE.replace("https://", "")}](${LIVE}) → **Coba dengan akun demo**.`,
  "",
  "## Daftar isi",
  "",
  ...guideSections.map((s, i) => `${i + 1}. [${s.title}](#${s.id})`),
  "",
];

guideSections.forEach((s, i) => {
  lines.push(`<a id="${s.id}"></a>`, "", `## ${i + 1}. ${s.title}`, "", `_${s.summary}_`, "");
  s.steps?.forEach((step, j) => lines.push(`${j + 1}. **${step.title}.** ${step.body}`));
  if (s.steps) lines.push("");
  s.points?.forEach((p) => lines.push(`- ${p}`));
  if (s.points) lines.push("");
  if (s.tip) lines.push(`> 💡 ${s.tip}`, "");
  if (s.links?.length) lines.push(`Buka: ${s.links.map((l) => `[${l.label}](${LIVE}${l.href})`).join(" · ")}`, "");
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
const out = path.join(process.cwd(), "docs", "PANDUAN.md");
writeFileSync(out, lines.join("\n"));
console.log(`✓ ${path.relative(process.cwd(), out)} (${guideSections.length} bagian)`);
