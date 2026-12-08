import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Chip, LogoMark, Sweep, Words, cueFrame, useEnterExit, usePop } from "./parts";
import { C, fontFamily } from "./theme";

type CardProps = { say: string; dur: number; voiceAt: number; speechFrames: number };

const center = { display: "flex", flexDirection: "column" as const, alignItems: "center", justifyContent: "center", fontFamily, color: C.white, textAlign: "center" as const };

/** Opening: the pain points, as kinetic type. */
export function Hook({ say, dur, voiceAt, speechFrames }: CardProps) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { opacity, blur } = useEnterExit(dur, 6, 10);
  const at = (w: string) => cueFrame(say, w, speechFrames, voiceAt);
  const l2 = at("catatan");
  const shake = f > l2 && f < l2 + 12 ? Math.sin((f - l2) * 2.2) * (12 - (f - l2)) * 0.9 : 0;
  const pains = [
    { text: "Stok selisih", at: at("Stok") },
    { text: "Bon lupa dicatat", at: at("bon") },
    { text: "Untung nggak jelas", at: at("untungnya") },
  ];
  return (
    <AbsoluteFill style={{ ...center, opacity, filter: `blur(${blur}px)` }}>
      <div style={{ fontSize: 130, fontWeight: 800, letterSpacing: -3, lineHeight: 1 }}>
        <Words text="Jualan rame," delay={voiceAt - 4} stagger={4} />
      </div>
      <div style={{ marginTop: 14, fontSize: 130, fontWeight: 800, letterSpacing: -3, lineHeight: 1.05, color: C.amber, transform: `translateX(${shake}px)` }}>
        <Words text="catatan berantakan?" delay={l2 - 3} stagger={4} />
      </div>
      <div style={{ display: "flex", gap: 26, marginTop: 70 }}>
        {pains.map((p) => {
          const s = spring({ frame: f - p.at, fps, config: { damping: 13, mass: 0.6 } });
          const strike = interpolate(f - p.at, [10, 22], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div key={p.text} style={{ position: "relative", padding: "18px 30px", borderRadius: 18, background: "rgba(251,113,133,0.14)", border: `1px solid ${C.rose}66`, fontSize: 38, fontWeight: 700, color: "#ffe4e6", opacity: s, transform: `translateY(${(1 - s) * 40}px) scale(${0.85 + 0.15 * s})` }}>
              <span style={{ color: C.rose, marginRight: 12 }}>✕</span>
              {p.text}
              <div style={{ position: "absolute", left: 70, top: "52%", height: 4, width: `calc(${strike}% - 90px)`, background: C.rose, borderRadius: 4 }} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

/** Logo reveal: the flow line draws itself, the name follows. */
export function Intro({ say, dur, voiceAt, speechFrames }: CardProps) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { opacity, blur } = useEnterExit(dur, 8, 10);
  const pop = usePop(2, 11);
  const draw = interpolate(f, [8, 34], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ring = (f % 45) / 45;
  const at = (w: string) => cueFrame(say, w, speechFrames, voiceAt);
  const pills = [
    { t: "Kasir", at: at("Kasir") },
    { t: "Stok", at: at("stok,") },
    { t: "Keuangan", at: at("keuangan") },
  ];
  return (
    <AbsoluteFill style={{ ...center, opacity, filter: `blur(${blur}px)` }}>
      <div style={{ position: "relative", transform: `scale(${pop}) rotate(${(1 - pop) * -25}deg)` }}>
        <div style={{ position: "absolute", inset: -30, borderRadius: 60, border: `3px solid ${C.mint}`, opacity: (1 - ring) * 0.6, transform: `scale(${1 + ring * 0.35})` }} />
        <LogoMark size={190} draw={draw} style={{ borderRadius: 44, boxShadow: `0 30px 80px rgba(0,0,0,0.45), 0 0 90px ${C.bright}66` }} />
      </div>
      <div style={{ marginTop: 46, fontSize: 132, fontWeight: 800, letterSpacing: -3 }}>
        {"MyzFlow".split("").map((ch, i) => {
          const s = spring({ frame: f - 14 - i * 2, fps, config: { damping: 12 } });
          return (
            <span key={i} style={{ display: "inline-block", opacity: s, transform: `translateY(${(1 - s) * 60}px)` }}>
              {ch}
            </span>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 18, marginTop: 30 }}>
        {pills.map((p) => (
          <Chip key={p.t} p={spring({ frame: f - p.at, fps, config: { damping: 13 } })}>
            {p.t}
          </Chip>
        ))}
      </div>
    </AbsoluteFill>
  );
}

/** Phones sliding up: it runs anywhere. */
export function Mobile({ dur }: CardProps) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { opacity, blur } = useEnterExit(dur, 10, 10);
  const phone = (src: string, delay: number, rot: number) => {
    const s = spring({ frame: f - delay, fps, config: { damping: 14, mass: 0.8 } });
    const bob = Math.sin((f + delay * 3) / 18) * 8;
    return (
      <div style={{ transform: `translateY(${(1 - s) * 500 + bob}px) rotate(${rot * s}deg)`, opacity: s }}>
        <div style={{ width: 330, height: 714, borderRadius: 52, padding: 12, background: "#0b1514", boxShadow: "0 50px 100px rgba(0,0,0,0.5), inset 0 0 0 2px rgba(255,255,255,0.12)" }}>
          <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top", borderRadius: 42 }} />
        </div>
      </div>
    );
  };
  return (
    <AbsoluteFill style={{ opacity, filter: `blur(${blur}px)`, flexDirection: "row", alignItems: "center", fontFamily, color: C.white }}>
      <div style={{ width: 820, paddingLeft: 140 }}>
        <Chip p={usePop(2)}>Responsif</Chip>
        <div style={{ marginTop: 28, fontSize: 104, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1 }}>
          <Words text="Laptop & HP." delay={4} stagger={4} />
        </div>
        <div style={{ marginTop: 20, fontSize: 44, fontWeight: 600, color: C.soft }}>
          <Words text="Tanpa instal apa pun." delay={14} stagger={3} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 46, alignItems: "flex-end" }}>
        {phone("phone-1.png", 6, -5)}
        <div style={{ marginBottom: 60 }}>{phone("phone-2.png", 12, 5)}</div>
      </div>
    </AbsoluteFill>
  );
}

/** Closing: tagline and where to try it. */
export function Cta({ dur }: CardProps) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { opacity } = useEnterExit(dur, 8, 14);
  const pop = usePop(0, 12);
  const url = spring({ frame: f - 26, fps, config: { damping: 11 } });
  const shine = interpolate((f - 40) % 70, [0, 30], [-30, 130], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ ...center, opacity }}>
      <LogoMark size={130} style={{ borderRadius: 32, transform: `scale(${pop})`, boxShadow: `0 0 80px ${C.bright}88` }} />
      <div style={{ marginTop: 34, fontSize: 92, fontWeight: 800, letterSpacing: -2 }}>
        <Words text="Toko rapi, untung jelas." delay={8} stagger={4} />
      </div>
      <div style={{ position: "relative", overflow: "hidden", marginTop: 46, padding: "22px 54px", borderRadius: 999, background: C.white, color: C.teal, fontSize: 56, fontWeight: 800, letterSpacing: -0.5, transform: `scale(${0.6 + 0.4 * url})`, opacity: url, boxShadow: `0 20px 60px rgba(0,0,0,0.35), 0 0 0 ${6 + Math.sin(f / 6) * 4}px ${C.mint}44` }}>
        myzflow.vercel.app
        <div style={{ position: "absolute", top: 0, bottom: 0, left: `${shine}%`, width: "18%", transform: "skewX(-20deg)", background: "linear-gradient(90deg, transparent, rgba(20,184,166,0.25), transparent)" }} />
      </div>
      <div style={{ marginTop: 28, fontSize: 32, fontWeight: 600, color: C.soft, opacity: url }}>Coba akun demo — gratis, tanpa daftar</div>
      <div style={{ position: "absolute", top: 36, right: 48, fontSize: 22, color: "rgba(255,255,255,0.45)", fontWeight: 600 }}>© 2026 m7ynzla</div>
    </AbsoluteFill>
  );
}

export { Sweep };
