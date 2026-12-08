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
import { scenes } from "../src/narration";

const ROOT = path.resolve(import.meta.dirname, "..");
const PUB = path.join(ROOT, "public");
const FPS = 30;
const AUDIO = /\.(mp3|wav|m4a|aac|ogg|flac)$/i;
/** Speaking speed used for estimates (characters per second, ElevenLabs Indonesian ≈ 15). */
const CPS = 15;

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
  // One recording for all scenes: cut it at the longest pauses (the breaks between scenes).
  const file = path.join(voiceDir, full);
  const total = durationOf(file);
  const all = silences(file);
  const gaps = all.filter(([s, e]) => s > 0.2 && e < total - 0.2);
  // Silence running to the end of the file is not part of the last scene.
  const tail = all.find(([, e]) => e >= total - 0.05);
  const end = tail ? tail[0] : total;
  const cuts = [...gaps]
    .sort((a, b) => b[1] - b[0] - (a[1] - a[0]))
    .slice(0, scenes.length - 1)
    .sort((a, b) => a[0] - b[0]);
  if (cuts.length === scenes.length - 1) {
    let prev = 0;
    cuts.forEach(([s, e], i) => {
      voices[i] = { src: `voice/${full}`, start: prev, len: s - prev };
      prev = e;
    });
    voices[scenes.length - 1] = { src: `voice/${full}`, start: prev, len: end - prev };
    mode = "full";
  } else {
    console.warn(`! full.${full.split(".").pop()}: hanya ketemu ${cuts.length} jeda (butuh ${scenes.length - 1}). Pakai jeda yang lebih panjang antar adegan, atau file per adegan.`);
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
  const speech = v ? v.len : s.say.length / CPS;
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
const md = [
  "# Narasi video promo MyzFlow (untuk ElevenLabs)",
  "",
  "> Dibuat otomatis oleh `npm run prepare-timeline` dari `src/narration.ts`. Ubah teksnya di sana, bukan di sini.",
  "",
  "**Videonya menyesuaikan suara kamu.** Panjang tiap adegan dihitung dari durasi audio ElevenLabs, jadi suara dan gambar pasti pas. Tidak perlu mengatur kecepatan bicara.",
  "",
  "## Pengaturan ElevenLabs yang disarankan",
  "",
  "- Model: **Eleven Multilingual v2** (bahasa Indonesia natural, dan mendukung tag jeda `<break>`).",
  "- Suara: pilih suara yang hangat dan jelas; coba beberapa di Voice Library dengan filter bahasa Indonesia.",
  "- Stability ±45 · Similarity ±75 · Style ±20 · Speed 1.0.",
  "",
  "## Cara A — satu file per adegan (paling presisi)",
  "",
  "Buat audio tiap baris di bawah, unduh MP3-nya, lalu simpan di `promo/public/voice/` dengan nama file persis seperti tertulis.",
  "",
  ...scenes.flatMap((s, i) => [
    `${i + 1}. \`${String(i + 1).padStart(2, "0")}-${s.key}.mp3\``,
    "",
    `   ${s.say}`,
    "",
  ]),
  "## Cara B — sekali tempel, satu file",
  "",
  "Tempel semua teks di bawah sekaligus (tag `<break>` membuat jeda antar adegan), unduh, lalu simpan sebagai `promo/public/voice/full.mp3`. Skrip memotongnya otomatis di jeda-jeda itu.",
  "",
  "```text",
  scenes.map((s) => s.say).join('\n<break time="1.2s" />\n'),
  "```",
  "",
  "Kalau hasil potongannya meleset (jedanya kurang terdengar), pakai Cara A.",
  "",
  "## Lalu render",
  "",
  "```powershell",
  "cd promo",
  "npm run render",
  "```",
  "",
  "Hasilnya: `promo/out/myzflow-promo.mp4`. Musik latar opsional: simpan sebagai `promo/public/music.mp3` sebelum render (volumenya otomatis dikecilkan saat ada suara).",
  "",
  `## Timeline saat ini (${mode === "estimate" ? "perkiraan, belum ada suara" : mode === "full" ? "dari full.mp3" : "dari file per adegan"})`,
  "",
  "| # | Adegan | Mulai | Durasi | Teks |",
  "|---|---|---|---|---|",
  ...timeline.map((x, i) => `| ${i + 1} | ${x.key} | ${t(x.from)} | ${(x.dur / FPS).toFixed(1)} s | ${scenes[i].sub ?? scenes[i].say} |`),
  "",
  `Total: ${(from / FPS).toFixed(1)} detik.`,
  "",
].join("\n");
writeFileSync(path.join(ROOT, "NARASI.md"), md);

console.log(`✓ timeline: ${(from / FPS).toFixed(1)} s, ${scenes.length} adegan, suara: ${mode}${music ? `, musik: ${music}` : ""}`);
