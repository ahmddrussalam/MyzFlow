"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Sparkles, X } from "lucide-react";
import { Button, Spinner } from "@/components/ui/button";
import { DropdownItem } from "@/components/ui/dropdown";
import { startNavProgress } from "@/components/nav-progress";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n/client";
/*
 * Guided product tour. Each step can live on another page (the tour navigates
 * there), points at an element marked with data-tour="…", and falls back to a
 * centred card when that element isn't on screen (e.g. the sidebar on phones).
 * Progress is kept in localStorage so a reload resumes, and "Lewati" ends it.
 */

interface TourStep {
  route?: string;
  /** data-tour values, first visible one wins (desktop vs mobile variants). */
  targets?: string[];
  title: string;
  body: string;
}

const STEPS: TourStep[] = [
  {
    title: "Selamat datang di MyzFlow 👋",
    body: "Ini toko demo berisi 60 hari transaksi. Tur singkat ini (±1 menit) menunjukkan cara memakai MyzFlow. Anda bisa melewatinya kapan saja.",
  },
  {
    route: "/dashboard",
    targets: ["stats"],
    title: "Ringkasan toko",
    body: "Saldo kas, penjualan, uang masuk dan keluar di bagian atas. Di bawahnya piutang, utang, dan kondisi stok. Ketuk kartu mana pun untuk melihat detailnya.",
  },
  {
    route: "/dashboard",
    targets: ["period"],
    title: "Pilih periode",
    body: "Ganti ke Hari ini, Minggu ini, Tahun ini, atau rentang tanggal sendiri. Angka dan grafik langsung menyesuaikan.",
  },
  {
    route: "/dashboard",
    targets: ["sidebar", "tabs"],
    title: "Semua menu ada di sini",
    body: "Transaksi, inventaris, utang-piutang, laporan, dan pengaturan dikelompokkan rapi. Angka merah menandakan stok menipis atau tagihan jatuh tempo.",
  },
  {
    route: "/sales/new",
    targets: ["picker"],
    title: "Kasir: pilih barang",
    body: "Cari nama barang atau scan barcode, lalu ketuk untuk memasukkan ke keranjang. Bisa jual per bungkus, slop, ons, kg, dan satuan lain.",
  },
  {
    route: "/sales/new",
    targets: ["checkout"],
    title: "Bayar, kembalian, atau bon",
    body: "Lunas tunai atau QRIS sekali ketuk, bisa juga bayar campuran. Kembalian dihitung otomatis. Kalau kurang bayar, sisanya jadi piutang pelanggan. Stok dan kas ter-update saat disimpan.",
  },
  {
    route: "/inventory/products",
    targets: ["products"],
    title: "Barang & stok",
    body: "Daftar barang dengan harga dan status stok. Buka satu barang untuk melihat riwayat stok (sebelum → sesudah) atau menyesuaikan stok dengan alasan.",
  },
  {
    route: "/reports/monthly",
    targets: ["report"],
    title: "Laporan untung-rugi",
    body: "Omzet, HPP, laba kotor, dan estimasi laba bersih dipisahkan dengan jelas. Ekspor ke CSV atau cetak sebagai PDF.",
  },
  {
    route: "/receivables",
    targets: ["debts"],
    title: "Bon pelanggan",
    body: "Semua bon yang belum lunas, lengkap dengan jatuh tempo. Catat cicilan atau pelunasan, dan uangnya otomatis masuk ke pemasukan.",
  },
  {
    targets: ["theme"],
    title: "Mode gelap & panduan",
    body: "Ganti tema terang/gelap di sini. Panduan lengkap ada di menu Panduan, dan tur ini bisa diulang dari sana.",
  },
  {
    title: "Siap dicoba! 🎉",
    body: "Silakan coba catat penjualan, tambah barang, atau buka laporan. Ini toko demo, jadi bebas bereksperimen.",
  },
];

const STORAGE_KEY = "myzflow-tour";
const START_EVENT = "myzflow:tour-start";

/** Starts (or restarts) the tour from anywhere, e.g. a "Mulai tur" button. */
export function startTour() {
  window.dispatchEvent(new Event(START_EVENT));
}

type Saved = { status: "active"; step: number } | { status: "done" };

function load(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
}

function save(v: Saved) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
}

function findTarget(names: string[] | undefined): HTMLElement | null {
  for (const name of names ?? []) {
    for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden") return el;
    }
  }
  return null;
}

export function Tour({ autoStart }: { autoStart: boolean }) {
  const { t } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLElement | null>(null);

  const finish = useCallback(() => {
    save({ status: "done" });
    setStep(null);
    setRect(null);
  }, []);

  const go = useCallback((n: number) => {
    if (n >= STEPS.length) return finish();
    save({ status: "active", step: n });
    setRect(null);
    setStep(n);
  }, [finish]);

  // Resume an unfinished tour, auto-start once for the demo account, or start on request.
  useEffect(() => {
    const saved = load();
    const timer = setTimeout(() => {
      if (saved?.status === "active") setStep(saved.step);
      else if (!saved && autoStart) go(0);
    }, 600);
    const onStart = () => go(0);
    window.addEventListener(START_EVENT, onStart);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(START_EVENT, onStart);
    };
  }, [autoStart, go]);

  // Navigate to the step's page, then wait for its target to appear.
  useEffect(() => {
    if (step === null) return;
    const s = STEPS[step];
    if (s.route && s.route !== pathname) {
      startNavProgress();
      router.push(s.route);
      return;
    }
    let cancelled = false;
    let tries = 0;
    const locate = () => {
      if (cancelled) return;
      const el = findTarget(s.targets);
      if (el) {
        targetRef.current = el;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        setTimeout(() => !cancelled && setRect(el.getBoundingClientRect()), 380);
      } else if (s.targets && tries++ < 40) {
        setTimeout(locate, 125);
      } else {
        targetRef.current = null;
        setRect(null);
      }
    };
    const t = setTimeout(locate, 50);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [step, pathname, router]);

  // Keep the spotlight glued to the target while scrolling/resizing.
  useEffect(() => {
    if (step === null) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => targetRef.current && setRect(targetRef.current.getBoundingClientRect()));
    };
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [step]);

  useLayoutEffect(() => {
    if (step !== null) cardRef.current?.focus({ preventScroll: true });
  }, [step, rect]);

  if (step === null || typeof document === "undefined") return null;
  const s = STEPS[step];
  // Hide the card until we're on the step's page and its target has been measured,
  // so "Lanjut" can never be pressed on the previous page.
  const navigating = Boolean(s.route && s.route !== pathname);
  const waiting = navigating || (Boolean(s.targets) && !rect && Boolean(findTarget(s.targets)));
  const last = step === STEPS.length - 1;

  // Card placement: under the target if there is room, else above; centred without a target.
  const pad = 8;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const mobile = vw < 640;
  let cardStyle: React.CSSProperties = {};
  if (rect && !mobile) {
    // Try below, above, right, left of the target; first one that fits wins.
    const width = 360;
    const height = 240;
    const gap = pad + 12;
    const clampX = (x: number) => Math.min(Math.max(12, x), vw - width - 12);
    const clampY = (y: number) => Math.min(Math.max(12, y), vh - height - 12);
    const centerX = clampX(rect.left + rect.width / 2 - width / 2);
    const centerY = clampY(rect.top + rect.height / 2 - height / 2);
    if (rect.bottom + gap + height < vh) cardStyle = { top: rect.bottom + gap, left: centerX, width };
    else if (rect.top - gap - height > 0) cardStyle = { top: rect.top - gap - height, left: centerX, width };
    else if (rect.right + gap + width < vw) cardStyle = { top: centerY, left: rect.right + gap, width };
    else if (rect.left - gap - width > 0) cardStyle = { top: centerY, left: rect.left - gap - width, width };
    else cardStyle = { top: clampY(vh / 2 - height / 2), left: clampX(vw / 2 - width / 2), width };
  }

  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Click shield: the page underneath is for looking at during the tour. */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-lg ring-2 ring-primary transition-all duration-300 ease-out"
          style={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: "0 0 0 9999px rgb(15 23 42 / 0.55)",
          }}
        />
      ) : (
        <div aria-hidden className="overlay-motion absolute inset-0 bg-slate-900/55" data-state="open" />
      )}

      {navigating && (
        <p className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-popover px-4 py-2 text-sm shadow-pop">
          <Spinner /> {" "}{t("Membuka halaman…")}</p>
      )}
      {!waiting && (
        <div
          ref={cardRef}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === "Escape") finish();
            if (e.key === "ArrowRight") go(step + 1);
            if (e.key === "ArrowLeft" && step > 0) go(step - 1);
          }}
          key={step}
          className={cn(
            "dialog-motion absolute rounded-xl border border-border bg-popover p-5 shadow-pop outline-none",
            !rect && "top-1/2 left-1/2 w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2",
            rect && mobile && "inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))]",
          )}
          data-state="open"
          style={rect && !mobile ? cardStyle : undefined}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
              <Sparkles className="size-3.5" aria-hidden /> {" "}{t("Tur MyzFlow ·")}{" "}{step + 1}/{STEPS.length}
            </p>
            <button type="button" onClick={finish} className="-mt-1 -mr-1 rounded-md p-1 text-muted-foreground hover:bg-muted" aria-label={t("Tutup tur")}>
              <X className="size-4" />
            </button>
          </div>
          <h2 id="tour-title" className="mt-2 text-base font-semibold">
            {t(s.title)}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(s.body)}</p>
          <div className="mt-3 flex gap-1" aria-hidden>
            {STEPS.map((_, i) => (
              <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-muted")} />
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between gap-2">
            {last ? (
              <span />
            ) : (
              <Button variant="ghost" size="sm" onClick={finish}>
                {t("Lewati tur")}</Button>
            )}
            <div className="flex gap-2">
              {step > 0 && (
                <Button variant="secondary" size="sm" onClick={() => go(step - 1)}>
                  {t("Kembali")}</Button>
              )}
              <Button size="sm" onClick={() => go(step + 1)} autoFocus>
                {step === 0 ? t("Mulai tur") : last ? t("Selesai") : t("Lanjut")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

export function StartTourButton({ className }: { className?: string }) {
  const { t } = useT();
  return (
    <Button variant="secondary" className={className} onClick={startTour}>
      <Sparkles /> {" "}{t("Mulai tur interaktif")}</Button>
  );
}

export function StartTourMenuItem() {
  const { t } = useT();
  return (
    <DropdownItem onSelect={() => setTimeout(startTour, 150)}>
      <Sparkles /> {" "}{t("Mulai tur interaktif")}</DropdownItem>
  );
}
