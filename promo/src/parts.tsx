import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, fontFamily } from "./theme";

/** Moving gradient, soft light blobs and a drifting grid behind everything. */
export function Background() {
  const f = useCurrentFrame();
  const a = Math.sin(f / 90) * 120;
  const b = Math.cos(f / 110) * 140;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1400px 900px at 20% 10%, ${C.teal} 0%, ${C.deep} 45%, ${C.ink} 100%)` }}>
      <div style={{ position: "absolute", width: 900, height: 900, left: 1150 + a, top: -250 + b, borderRadius: "50%", background: C.bright, opacity: 0.22, filter: "blur(140px)" }} />
      <div style={{ position: "absolute", width: 800, height: 800, left: -200 - b, top: 500 + a / 2, borderRadius: "50%", background: C.mint, opacity: 0.12, filter: "blur(150px)" }} />
      <AbsoluteFill
        style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          backgroundPosition: `${(f * 0.4) % 64}px ${(f * 0.25) % 64}px`,
          maskImage: "radial-gradient(ellipse at center, black 30%, transparent 80%)",
        }}
      />
    </AbsoluteFill>
  );
}

/** The MyzFlow mark; `draw` (0…1) animates the flow line being drawn. */
export function LogoMark({ size, draw = 1, style }: { size: number; draw?: number; style?: CSSProperties }) {
  const len = 52;
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} style={style}>
      <rect width="32" height="32" rx="8" fill={C.white} />
      <path
        d="M7 21.5V12.5l5.5 6 3.5-4 3.5 4 5.5-6v9"
        fill="none"
        stroke={C.teal}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={len}
        strokeDashoffset={len * (1 - draw)}
      />
    </svg>
  );
}

/** Springs 0→1 starting at `delay` frames. */
export function usePop(delay = 0, damping = 14) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping, mass: 0.7 } });
}

/** Words rising in one after another. */
export function Words({ text, delay = 0, stagger = 3, style }: { text: string; delay?: number; stagger?: number; style?: CSSProperties }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <span style={{ display: "inline", ...style }}>
      {text.split(" ").map((w, i) => {
        const p = spring({ frame: f - delay - i * stagger, fps, config: { damping: 15, mass: 0.6 } });
        return (
          <span key={i} style={{ display: "inline-block", whiteSpace: "pre", opacity: p, transform: `translateY(${(1 - p) * 40}px)`, filter: `blur(${(1 - p) * 6}px)` }}>
            {w}
            {i < text.split(" ").length - 1 ? " " : ""}
          </span>
        );
      })}
    </span>
  );
}

export function Chip({ children, p = 1, tone = C.mint }: { children: ReactNode; p?: number; tone?: string }) {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 20px",
        borderRadius: 999,
        background: "rgba(255,255,255,0.08)",
        border: "1px solid rgba(255,255,255,0.16)",
        color: tone,
        fontFamily,
        fontWeight: 700,
        fontSize: 24,
        letterSpacing: 0.3,
        opacity: p,
        transform: `scale(${0.8 + 0.2 * p})`,
        backdropFilter: "blur(6px)",
      }}
    >
      <span style={{ width: 9, height: 9, borderRadius: 9, background: tone, boxShadow: `0 0 14px ${tone}` }} />
      {children}
    </div>
  );
}

/** A light streak that sweeps across at a cut, like a whip pan. */
export function Sweep() {
  const f = useCurrentFrame();
  const x = interpolate(f, [0, 12], [-60, 160], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  if (f > 13) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      <div style={{ position: "absolute", top: "-20%", left: `${x}%`, width: "28%", height: "140%", transform: "skewX(-18deg)", background: `linear-gradient(90deg, transparent, ${C.mint}55, ${C.white}aa, ${C.mint}55, transparent)`, filter: "blur(18px)" }} />
    </AbsoluteFill>
  );
}

/** Fade, lift and slight blur when a scene enters and leaves. */
export function useEnterExit(dur: number, enter = 14, exit = 10) {
  const f = useCurrentFrame();
  const inP = interpolate(f, [0, enter], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const outP = interpolate(f, [dur - exit, dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  return { inP, outP, opacity: inP * (1 - outP), blur: (1 - inP) * 10 + outP * 12, scale: 0.96 + 0.04 * inP + 0.05 * outP };
}

/**
 * Subtitles for one scene: the sentence being spoken, with the current word lit up.
 * Word timing is spread over the measured length of the voice clip.
 */
export function Captions({ text, startAt, speech }: { text: string; startAt: number; speech: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (f - startAt) / fps;
  if (t < 0) return null;
  const sentences = text.split(/(?<=[.?!:])\s+/);
  const total = text.replace(/\s+/g, "").length;
  // Each word gets time in proportion to its length; sentence ends add a small pause.
  let acc = 0;
  const timed = sentences.map((s) => {
    const words = s.split(" ").map((w) => {
      const start = (acc / total) * speech;
      acc += w.length;
      return { w, start, end: (acc / total) * speech };
    });
    return { words, start: words[0].start, end: words.at(-1)!.end };
  });
  const idx = Math.max(0, timed.findIndex((s, i) => t < s.end || i === timed.length - 1));
  const cur = timed[idx];
  const local = Math.max(0, (t - cur.start) * fps);
  const p = spring({ frame: local, fps, config: { damping: 16, mass: 0.5 } });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 54, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
      <div
        style={{
          maxWidth: 1400,
          padding: "16px 30px",
          borderRadius: 18,
          background: "rgba(3,22,20,0.78)",
          border: "1px solid rgba(255,255,255,0.12)",
          boxShadow: "0 18px 50px rgba(0,0,0,0.35)",
          fontFamily,
          fontWeight: 700,
          fontSize: 40,
          lineHeight: 1.3,
          color: C.white,
          textAlign: "center",
          opacity: p,
          transform: `translateY(${(1 - p) * 18}px) scale(${0.97 + 0.03 * p})`,
        }}
      >
        {cur.words.map((w, i) => {
          const on = t >= w.start && t < w.end + 0.05;
          const done = t >= w.end;
          return (
            <span key={i} style={{ color: on ? C.amber : done ? C.white : "rgba(255,255,255,0.55)", transition: "none" }}>
              {w.w}
              {i < cur.words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Thin progress line along the top edge. */
export function Progress({ total }: { total: number }) {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", top: 0, left: 0, height: 6, width: `${(f / total) * 100}%`, background: `linear-gradient(90deg, ${C.bright}, ${C.mint})`, boxShadow: `0 0 16px ${C.mint}` }} />
  );
}

/** Frame at which `word` is spoken inside `text` (proportional estimate). */
export function cueFrame(text: string, word: string, speechFrames: number, startAt: number) {
  const i = text.toLowerCase().indexOf(word.toLowerCase());
  const before = text.slice(0, Math.max(0, i)).replace(/\s+/g, "").length;
  return startAt + Math.round((before / text.replace(/\s+/g, "").length) * speechFrames);
}
