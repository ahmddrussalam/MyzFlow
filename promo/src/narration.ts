/**
 * The single source for the promo's words: what the voice-over says (for ElevenLabs),
 * what the subtitle shows, and the on-screen titles. `npm run prepare-timeline`
 * turns this into NARASI.md and the timeline the video is cut to.
 */
export type SceneKind = "card" | "screen";

export type Focus = { at: number; x: number; y: number; zoom: number };

export type SceneDef = {
  key: string;
  kind: SceneKind;
  /**
   * Read by the voice-over (ElevenLabs v3). [tags] set the delivery and are never shown;
   * words are spelled the way they should sound (kiuris, pe-de-ef, hape, URL).
   */
  say: string;
  /** Shown as subtitles; defaults to `say`. */
  sub?: string;
  /** Screen scenes: small label, big headline, the address shown in the browser bar. */
  label?: string;
  headline?: string;
  url?: string;
  layout?: "center" | "side";
  /** Camera moves over the 1600×900 footage, `at` = 0…1 of the scene. */
  focus?: Focus[];
};

const W = 1600;
const H = 900;
const whole = { x: W / 2, y: H / 2, zoom: 1 };

export const scenes: SceneDef[] = [
  {
    key: "hook",
    kind: "card",
    say: "[curious] Jualan rame... tapi catatan masih berantakan? [sighs] Stok sering selisih, bon pelanggan lupa dicatat, dan untungnya nggak pernah jelas.",
  },
  {
    key: "intro",
    kind: "card",
    say: "[excited] Kenalin, MyzFlow! Kasir, stok, dan keuangan toko kamu, semuanya dalam satu aplikasi.",
  },
  {
    key: "demo",
    kind: "screen",
    say: "[happily] Mau coba? Cukup satu klik pakai akun demo, langsung masuk tanpa perlu daftar.",
    label: "Akun demo",
    headline: "Coba tanpa daftar",
    url: "myzflow.vercel.app/login",
    layout: "side",
    focus: [
      { at: 0, ...whole },
      { at: 0.35, x: 420, y: 520, zoom: 1.45 },
      { at: 0.75, x: 420, y: 520, zoom: 1.45 },
      { at: 1, ...whole },
    ],
  },
  {
    key: "tour",
    kind: "screen",
    say: "[warm, friendly tone] Pertama kali masuk, tur singkat langsung memandu kamu. Bisa dilewati kapan saja.",
    label: "Tur interaktif",
    headline: "Dipandu dari awal",
    url: "myzflow.vercel.app/dashboard",
    layout: "center",
    focus: [
      { at: 0, ...whole },
      { at: 0.3, x: 800, y: 420, zoom: 1.35 },
      { at: 1, x: 800, y: 440, zoom: 1.25 },
    ],
  },
  {
    key: "dashboard",
    kind: "screen",
    say: "[confident] Di dashboard, saldo kas, penjualan, piutang, dan stok yang menipis kelihatan dalam sekali lihat.",
    label: "Dashboard",
    headline: "Semua angka, sekali lihat",
    url: "myzflow.vercel.app/dashboard",
    layout: "side",
    focus: [
      { at: 0, x: 960, y: 300, zoom: 1.3 },
      { at: 0.5, x: 1000, y: 380, zoom: 1.15 },
      { at: 1, ...whole },
    ],
  },
  {
    key: "cashier",
    kind: "screen",
    say: "[excited] Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, kiuris, atau campuran. Kembaliannya dihitung otomatis.",
    sub: "Di kasir, cari barang, pilih satuannya, lalu bayar. Tunai, QRIS, atau campuran. Kembaliannya dihitung otomatis.",
    label: "Kasir",
    headline: "Jualan secepat kilat",
    url: "myzflow.vercel.app/sales/new",
    layout: "center",
    focus: [
      { at: 0, ...whole },
      { at: 0.25, x: 700, y: 420, zoom: 1.35 },
      { at: 0.6, x: 1250, y: 450, zoom: 1.35 },
      { at: 1, x: 1250, y: 620, zoom: 1.3 },
    ],
  },
  {
    key: "saved",
    kind: "screen",
    say: "Begitu disimpan, stok dan kas langsung ter-apdet. Struknya siap dicetak, atau disimpan jadi pe-de-ef.",
    sub: "Begitu disimpan, stok dan kas langsung ter-update. Struknya siap dicetak, atau disimpan jadi PDF.",
    label: "Otomatis",
    headline: "Stok & kas langsung beres",
    url: "myzflow.vercel.app/sales",
    layout: "side",
    focus: [
      { at: 0, ...whole },
      { at: 0.55, ...whole },
      { at: 0.8, x: 880, y: 360, zoom: 1.5 },
      { at: 1, x: 880, y: 360, zoom: 1.55 },
    ],
  },
  {
    key: "stock",
    kind: "screen",
    say: "Satu barang bisa dijual per butir, per kilo, atau per tray. Stoknya tetap akurat, lengkap dengan riwayatnya.",
    label: "Multi-satuan",
    headline: "Butir, kilo, tray — stok tetap pas",
    url: "myzflow.vercel.app/inventory/products",
    layout: "center",
    focus: [
      { at: 0, ...whole },
      { at: 0.45, x: 800, y: 450, zoom: 1.1 },
      { at: 1, x: 1250, y: 420, zoom: 1.4 },
    ],
  },
  {
    key: "debts",
    kind: "screen",
    say: "[reassuring] Penjualan bon otomatis jadi piutang. Catat cicilan atau pelunasan, dan nggak ada lagi yang terlewat.",
    label: "Piutang",
    headline: "Bon pelanggan nggak terlewat",
    url: "myzflow.vercel.app/receivables",
    layout: "side",
    focus: [
      { at: 0, ...whole },
      { at: 0.5, x: 800, y: 420, zoom: 1.15 },
      { at: 1, x: 640, y: 380, zoom: 1.4 },
    ],
  },
  {
    key: "reports",
    kind: "screen",
    say: "[confident] Laporan harian sampai tahunan: omzet, laba kotor, laba bersih, dan arus kas. Tinggal ekspor ke Excel.",
    label: "Laporan",
    headline: "Untung-rugi jelas",
    url: "myzflow.vercel.app/reports/monthly",
    layout: "center",
    focus: [
      { at: 0, x: 900, y: 300, zoom: 1.25 },
      { at: 0.6, x: 900, y: 450, zoom: 1.1 },
      { at: 1, ...whole },
    ],
  },
  {
    key: "extras",
    kind: "screen",
    say: "[happily] Ada mode gelap, dua bahasa, Indonesia dan Inggris, serta pilihan mata uang Rupiah atau Dolar.",
    label: "Fleksibel",
    headline: "Mode gelap · ID / EN · Rp / $",
    url: "myzflow.vercel.app/dashboard",
    layout: "side",
    focus: [
      { at: 0, ...whole },
      { at: 0.2, x: 300, y: 720, zoom: 1.5 },
      { at: 0.5, x: 300, y: 720, zoom: 1.5 },
      { at: 0.75, x: 700, y: 420, zoom: 1.1 },
      { at: 1, ...whole },
    ],
  },
  {
    key: "mobile",
    kind: "card",
    say: "Jalan di laptop maupun hape, tanpa perlu instal apa pun.",
    sub: "Jalan di laptop maupun HP, tanpa perlu instal apa pun.",
  },
  {
    key: "cta",
    kind: "card",
    say: "[excited] MyzFlow... Toko rapi, untung jelas! Coba gratis sekarang di myzflow titik vercel titik app.",
    sub: "MyzFlow. Toko rapi, untung jelas. Coba gratis sekarang di myzflow.vercel.app",
  },
];

/** Text without [audio tags], for subtitles and timing. */
export const plain = (text: string) => text.replace(/\[[^\]]*\]\s*/g, "").replace(/\s+/g, " ").trim();

export type TimedWord = { w: string; start: number; end: number };
export type TimedSentence = { text: string; words: TimedWord[]; start: number; end: number };

/**
 * When each sentence and word is on screen, in seconds from the start of the scene's voice.
 * Words get time in proportion to their length. Used by the subtitles and by the transcript
 * (TRANSKRIP.md), so the timestamps in the transcript are exactly what the video shows.
 */
export function timeWords(text: string, speech: number): TimedSentence[] {
  const sentences = text.split(/(?<=[.?!:])\s+/);
  const total = text.replace(/\s+/g, "").length;
  let acc = 0;
  return sentences.map((sentence) => {
    const words = sentence.split(" ").map((w) => {
      const start = (acc / total) * speech;
      acc += w.length;
      return { w, start, end: (acc / total) * speech };
    });
    return { text: sentence, words, start: words[0].start, end: words.at(-1)!.end };
  });
}
