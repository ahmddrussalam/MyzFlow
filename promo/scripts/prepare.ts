/**
 * Builds src/timeline.json (scene lengths in frames) and NARASI.md from src/narration.ts.
 *
 * Scene length follows the voice-over, so the picture always matches the audio:
 *   1. public/voice/01-hook.mp3, 02-intro.mp3, …  one file per scene (most precise), or
 *   2. public/voice/full.mp3                       one file for everything; it is split at the
 *                                                  pauses between scenes automatically, or
 *   3. no voice yet                                lengths are estimated (preview).
 * Optional background music: public/music.mp3 (any common audio format).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { plain, scenes, timeWords } from "../src/narration";

const ROOT = path.resolve(import.meta.dirname, "..");
const PUB = path.join(ROOT, "public");
const FPS = 30;
const AUDIO = /\.(mp3|wav|m4a|aac|ogg|flac)$/i;
/** Speaking speed used for estimates (characters per second, ElevenLabs Indonesian ≈ 14). */
const CPS = 14;

function findFfmpeg(): string {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  if (spawnSync("ffmpeg", ["-version"]).status === 0) return "ffmpeg";
  const local = process.env.LOCALAPPDATA ?? "";
  const pkgs = path.join(local, "Microsoft", "WinGet", "Packages");
  const found: string[] = [path.join(local, "Microsoft", "WinGet", "Links", "ffmpeg.exe")];
  if (existsSync(pkgs)) {
    for (const d of readdirSync(pkgs).filter((x) => x.startsWith("Gyan.FFmpeg"))) {
      for (const sub of readdirSync(path.join(pkgs, d))) found.push(path.join(pkgs, d, sub, "bin", "ffmpeg.exe"));
    }
  }
  return found.find((f) => existsSync(f)) ?? "ffmpeg";
}
const FFMPEG = findFfmpeg();

/** ffmpeg prints media info on stderr; read the duration from it. */
function durationOf(file: string): number {
  const r = spawnSync(FFMPEG, ["-hide_banner", "-i", file], { encoding: "utf8" });
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr ?? "");
  if (!m) throw new Error(`Tidak bisa membaca durasi ${file}. Pastikan ffmpeg terpasang.`);
  return +m[1] * 3600 + +m[2] * 60 + +m[3];
}

/** Silent stretches in a file, as [start, end] seconds. */
function silences(file: string): Array<[number, number]> {
  const r = spawnSync(FFMPEG, ["-hide_banner", "-i", file, "-af", "silencedetect=noise=-38dB:d=0.35", "-f", "null", "-"], { encoding: "utf8" });
  const out: Array<[number, number]> = [];
  let start = 0;
  for (const line of (r.stderr ?? "").split("\n")) {
    const s = /silence_start: ([\d.]+)/.exec(line);
    const e = /silence_end: ([\d.]+)/.exec(line);
    if (s) start = +s[1];
    if (e) out.push([start, +e[1]]);
  }
  return out;
}

const voiceDir = path.join(PUB, "voice");
const files = existsSync(voiceDir) ? readdirSync(voiceDir).filter((f) => AUDIO.test(f)) : [];
const perScene = (i: number, key: string) =>
  files.find((f) => f.toLowerCase().startsWith(`${String(i + 1).padStart(2, "0")}-${key}`)) ??
  files.find((f) => f.toLowerCase().startsWith(String(i + 1).padStart(2, "0")));
const full = files.find((f) => /^full\./i.test(f));

type Voice = { src: string; start: number; len: number };
const voices: Array<Voice | null> = scenes.map((s, i) => {
  const f = perScene(i, s.key);
  return f ? { src: `voice/${f}`, start: 0, len: durationOf(path.join(voiceDir, f)) } : null;
});
let mode: "files" | "full" | "estimate" = voices.every(Boolean) ? "files" : "estimate";

if (mode === "estimate" && full) {
  // One recording for all scenes. Each scene change should sit in a pause; pick, for every
  // change, the pause closest to where it is expected from the amount of text per scene,
  // preferring longer pauses. Works even when ElevenLabs makes the [pause] fairly short.
  const file = path.join(voiceDir, full);
  const total = durationOf(file);
  const all = silences(file);
  const head = all.find(([s]) => s <= 0.05);
  const tail = all.find(([, e]) => e >= total - 0.05);
  const begin = head ? head[1] : 0;
  const end = tail ? tail[0] : total;
  const gaps = all.filter(([s, e]) => s > begin + 0.2 && e < end - 0.2 && e - s >= 0.18);
  const weights = scenes.map((sc) => plain(sc.say).length);
  const sum = weights.reduce((a, b) => a + b, 0);
  const avg = (end - begin) / scenes.length;
  const cuts: Array<[number, number]> = [];
  let acc = 0;
  let from = 0; // index into gaps
  for (let k = 0; k < scenes.length - 1; k++) {
    acc += weights[k];
    const expected = begin + ((end - begin) * acc) / sum;
    const left = scenes.length - 2 - k; // cuts still needed after this one
    let best = -1;
    let bestCost = Infinity;
    for (let g = from; g < gaps.length - left; g++) {
      const [s, e] = gaps[g];
      const cost = Math.abs((s + e) / 2 - expected) / avg - 1.2 * Math.min(e - s, 1.5);
      if (cost < bestCost) {
        bestCost = cost;
        best = g;
      }
    }
    if (best < 0) break;
    cuts.push(gaps[best]);
    from = best + 1;
  }
  if (cuts.length === scenes.length - 1) {
    let prev = begin;
    cuts.forEach(([s, e], k) => {
      voices[k] = { src: `voice/${full}`, start: prev, len: s - prev };
      prev = e;
    });
    voices[scenes.length - 1] = { src: `voice/${full}`, start: prev, len: end - prev };
    mode = "full";
  } else {
    console.warn(`! ${full}: jeda antar adegan tidak cukup jelas (ketemu ${gaps.length}). Beri jeda lebih panjang, atau pakai file per adegan.`);
  }
}

const music = existsSync(PUB) ? readdirSync(PUB).find((f) => /^music\./i.test(f) && AUDIO.test(f)) : undefined;
const footage = JSON.parse(readFileSync(path.join(ROOT, "src", "footage.json"), "utf8")) as {
  scenes: Array<{ key: string; start: number; end: number }>;
};

const LEAD = 0.35;
const TAIL = 0.55;
let from = 0;
const timeline = scenes.map((s, i) => {
  const v = voices[i];
  const speech = v ? v.len : plain(s.say).length / CPS;
  const lead = i === 0 ? 0.6 : LEAD;
  const seconds = Math.max(2.8, lead + speech + (s.kind === "card" ? TAIL + 0.25 : TAIL));
  const dur = Math.round(seconds * FPS);
  const clip = footage.scenes.find((c) => c.key === s.key);
  const item = {
    key: s.key,
    from,
    dur,
    voiceAt: Math.round(lead * FPS),
    speech: +speech.toFixed(3),
    voice: v ? { src: v.src, start: +v.start.toFixed(3), len: +v.len.toFixed(3) } : null,
    clip: clip ? { start: clip.start, end: clip.end } : null,
  };
  from += dur;
  return item;
});

writeFileSync(
  path.join(ROOT, "src", "timeline.json"),
  JSON.stringify({ fps: FPS, durationInFrames: from, mode, music: music ?? null, scenes: timeline }, null, 2),
);

// ── NARASI.md: the voice-over script for ElevenLabs ─────────────────────────
const t = (f: number) => {
  const s = f / FPS;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
};
const paste = scenes.map((sc) => sc.say).join("\n\n[pause]\n\n");
const md = [
  "# Narasi video promo MyzFlow — ElevenLabs v3",
  "",
  "> Dibuat otomatis oleh `npm run prepare-timeline` dari `src/narration.ts` (ubah teksnya di sana).",
  "",
  "Teks di dalam `[ ]` adalah **tag suara ElevenLabs v3**: mengatur gaya bicara (`[excited]`, `[curious]`, `[sighs]`, …) dan jeda (`[pause]`). Tag ini **tidak dibaca** dan **tidak muncul di subtitle**. Beberapa kata sengaja ditulis sesuai bunyinya (*kiuris* = QRIS, *pe-de-ef* = PDF, *hape* = HP, *myzflow titik vercel titik app*); subtitle tetap menampilkan tulisan aslinya.",
  "",
  "**Suara dan subtitle otomatis sinkron.** Saat render, panjang tiap adegan mengikuti audio kamu, lalu suara diletakkan di awal adegannya dan subtitle menyala kata demi kata mengikuti suara itu.",
  "",
  "## 1. Pengaturan di ElevenLabs",
  "",
  "- Model: **Eleven v3** (wajib, karena tag `[ ]` hanya bekerja di v3).",
  "- Suara: pilih yang hangat dan jelas, cocok untuk iklan; dengarkan dulu contoh kalimat bahasa Indonesia.",
  "- Stability: **Natural** (atau Creative kalau mau lebih ekspresif).",
  "- Kalau ada tag yang ikut terbaca, hapus tag itu saja lalu generate ulang.",
  "",
  "## 2. Teks untuk ditempel (sekali tempel)",
  "",
  "Salin semua teks di kotak ini ke ElevenLabs, generate, unduh MP3-nya, lalu simpan sebagai **`promo/public/voice/full.mp3`**.",
  "",
  "```text",
  paste,
  "```",
  "",
  "## 3. Render",
  "",
  "```powershell",
  "cd promo",
  "npm run render",
  "```",
  "",
  "Skrip memotong `full.mp3` per adegan di jeda-jeda `[pause]`, menyesuaikan panjang tiap adegan dengan suaranya, lalu merender `promo/out/myzflow-promo.mp4` lengkap dengan suara dan subtitle. Musik latar opsional: simpan sebagai `promo/public/music.mp3`.",
  "",
  "Mau cek dulu sebelum render? `npm run studio` membuka pratinjau di browser.",
  "",
  `## Timeline video (${mode === "estimate" ? "video sekarang, sebelum ada suara" : mode === "full" ? "mengikuti full.mp3" : "mengikuti file per adegan"})`,
  "",
  "| # | Adegan | Mulai | Durasi | Yang dibaca | Subtitle |",
  "|---|---|---|---|---|---|",
  ...timeline.map((x, i) => `| ${i + 1} | ${x.key} | ${t(x.from)} | ${(x.dur / FPS).toFixed(1)} s | ${scenes[i].say} | ${scenes[i].sub ?? plain(scenes[i].say)} |`),
  "",
  `Total: ${(from / FPS).toFixed(1)} detik.`,
  "",
  "## Cadangan: satu file per adegan",
  "",
  "Kalau potongan otomatis dari `full.mp3` meleset (misalnya jeda antar adegan terlalu pendek), buat tiap baris sebagai file sendiri dan simpan di `promo/public/voice/` dengan nama berikut. File per adegan dipakai lebih dulu daripada `full.mp3`.",
  "",
  ...scenes.flatMap((sc, i) => [`${i + 1}. \`${String(i + 1).padStart(2, "0")}-${sc.key}.mp3\` — ${sc.say}`]),
  "",
].join("\n");
writeFileSync(path.join(ROOT, "NARASI.md"), md);

// ── TRANSKRIP: the narration with [start – end] per sentence, exactly as the video shows it ──
// Same timing function as the on-screen subtitles (timeWords), so the brackets match the video.
const ts = (sec: number) => {
  const m = Math.floor(sec / 60);
  return `${String(m).padStart(2, "0")}:${(sec - m * 60).toFixed(2).padStart(5, "0")}`;
};
const srtTs = (sec: number) => {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3_600_000), m = Math.floor(ms / 60_000) % 60, s2 = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s2).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
};
const split = (x: string) => x.split(/(?<=[.?!:])\s+/);
const sceneNames: Record<string, string> = {
  hook: "Pembuka", intro: "Perkenalan", demo: "Akun demo", tour: "Tur", dashboard: "Dashboard", cashier: "Kasir",
  saved: "Simpan & struk", stock: "Stok multi-satuan", debts: "Piutang", reports: "Laporan", extras: "Mode gelap & bahasa",
  mobile: "Laptop & HP", cta: "Penutup",
};
type Line = { scene: number; key: string; start: number; end: number; say: string; sub: string };
const lines: Line[] = [];
timeline.forEach((x, i) => {
  const sc = scenes[i];
  const shown = sc.sub ?? plain(sc.say);
  const spoken = split(plain(sc.say));
  const at = (x.from + x.voiceAt) / FPS;
  const timed = timeWords(shown, x.speech);
  timed.forEach((st, j) =>
    lines.push({ scene: i + 1, key: sc.key, start: at + st.start, end: at + st.end, say: spoken.length === timed.length ? spoken[j] : st.text, sub: st.text }),
  );
});
const bracket = (l: Line) => `[${ts(l.start)} – ${ts(l.end)}]`;
const txt = lines.map((l) => `${bracket(l)} ${l.say}`).join("\n") + "\n";
writeFileSync(path.join(ROOT, "TRANSKRIP.txt"), txt);
writeFileSync(path.join(ROOT, "TRANSKRIP.srt"), lines.map((l, i) => `${i + 1}\n${srtTs(l.start)} --> ${srtTs(l.end)}\n${l.sub}\n`).join("\n"));
const tmd = [
  "# Transkrip suara video promo MyzFlow",
  "",
  "> Dibuat otomatis oleh `npm run prepare-timeline`. Waktu di dalam `[ ]` dihitung dengan rumus yang sama dengan subtitle di video, jadi persis sama dengan `out/myzflow-promo.mp4`.",
  "",
  "`[mulai – selesai]` = kapan kalimat itu tampil sebagai subtitle di video (menit:detik). Teksnya ditulis sesuai bunyi supaya dibaca benar oleh AI (*kiuris* = QRIS, *pe-de-ef* = PDF, *hape* = HP).",
  "",
  "## Cara pakai di ElevenLabs + CapCut",
  "",
  "1. **ElevenLabs:** buat audio **satu per kalimat** (paling presisi) atau satu per adegan. Tempel teksnya saja, tanpa `[waktu]`.",
  "2. **CapCut:** masukkan video `out/myzflow-promo.mp4`. Impor `TRANSKRIP.srt` (Teks → Impor/Caption lokal) sebagai panduan; matikan atau hapus lagi setelah selesai, karena subtitle sudah ada di video.",
  "3. Taruh tiap audio dengan **awal klip tepat di waktu `mulai`**.",
  "4. Kalau audionya lebih panjang/pendek dari jatahnya (lihat **durasi**), ubah **Kecepatan** klip audio di CapCut sampai panjangnya sama dengan durasi itu. Selisih kecil (±5%) tidak terasa.",
  "",
  ...scenes.flatMap((sc, i) => {
    const x = timeline[i];
    const own = lines.filter((l) => l.scene === i + 1);
    return [
      `### ${i + 1}. ${sceneNames[sc.key] ?? sc.key}  ·  adegan ${ts(x.from / FPS)} – ${ts((x.from + x.dur) / FPS)}`,
      "",
      ...own.map((l) => `${bracket(l)} ${l.say}  \n_durasi ${(l.end - l.start).toFixed(2)} dtk · subtitle: ${l.sub}_`),
      "",
    ];
  }),
  `Total video: ${ts(from / FPS)} (${(from / FPS).toFixed(2)} detik, ${FPS} fps).`,
  "",
  "Versi tanpa keterangan (siap salin): `TRANSKRIP.txt`. Subtitle untuk panduan di CapCut: `TRANSKRIP.srt`.",
  "",
].join("\n");
writeFileSync(path.join(ROOT, "TRANSKRIP.md"), tmd);

console.log(`✓ timeline: ${(from / FPS).toFixed(1)} s, ${scenes.length} adegan, suara: ${mode}${music ? `, musik: ${music}` : ""}`);
