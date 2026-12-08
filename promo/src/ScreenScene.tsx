import { AbsoluteFill, Easing, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Focus, SceneDef } from "./narration";
import { Chip, Sweep, Words, useEnterExit, usePop } from "./parts";
import { C, FOOT_H, FOOT_W, fontFamily } from "./theme";

export type Clip = { start: number; end: number };

/** Camera position at progress p (0…1), eased between keyframes. */
function cameraAt(focus: Focus[] | undefined, p: number): Focus {
  const keys = focus?.length ? focus : [{ at: 0, x: FOOT_W / 2, y: FOOT_H / 2, zoom: 1 }];
  if (p <= keys[0].at) return keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (p <= b.at) {
      const e = Easing.inOut(Easing.cubic)((p - a.at) / Math.max(0.0001, b.at - a.at));
      return { at: p, x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, zoom: a.zoom + (b.zoom - a.zoom) * e };
    }
  }
  return keys.at(-1)!;
}

/** The recorded app inside a browser window, with a moving camera. */
function Browser({ def, clip, dur, width }: { def: SceneDef; clip: Clip; dur: number; width: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const height = (width * FOOT_H) / FOOT_W;
  const cam = cameraAt(def.focus, Math.min(1, f / dur));
  const base = width / FOOT_W;
  const k = base * cam.zoom;
  // Keep the focus point centred but never show past the edges of the footage.
  const tx = Math.min(0, Math.max(width - FOOT_W * k, width / 2 - cam.x * k));
  const ty = Math.min(0, Math.max(height - FOOT_H * k, height / 2 - cam.y * k));
  // Fit the recorded action to the scene length (the voice decides the length).
  const clipLen = clip.end - clip.start;
  const rate = Math.min(2.5, Math.max(0.35, clipLen / (dur / fps)));
  return (
    <div style={{ width, borderRadius: 18, overflow: "hidden", background: "#0b1514", border: "1px solid rgba(255,255,255,0.16)", boxShadow: "0 50px 120px rgba(0,0,0,0.55), 0 0 0 1px rgba(0,0,0,0.3)" }}>
      <div style={{ height: 44, display: "flex", alignItems: "center", gap: 9, padding: "0 18px", background: "#10201e", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <span key={c} style={{ width: 13, height: 13, borderRadius: 13, background: c }} />
        ))}
        <div style={{ marginLeft: 18, flex: 1, maxWidth: 560, height: 28, borderRadius: 8, background: "rgba(255,255,255,0.07)", color: C.soft, fontFamily, fontSize: 16, fontWeight: 600, display: "flex", alignItems: "center", padding: "0 14px", gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, border: `2px solid ${C.mint}` }} />
          {def.url}
        </div>
      </div>
      <div style={{ position: "relative", width, height, overflow: "hidden", background: "#fff" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: FOOT_W, height: FOOT_H, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${k})` }}>
          <OffthreadVideo
            src={staticFile("footage/main.mp4")}
            trimBefore={Math.round(clip.start * fps)}
            trimAfter={Math.round(clip.end * fps)}
            playbackRate={rate}
            muted
            style={{ width: FOOT_W, height: FOOT_H }}
          />
        </div>
      </div>
    </div>
  );
}

export function ScreenScene({ def, clip, dur, index, count }: { def: SceneDef; clip: Clip; dur: number; index: number; count: number }) {
  const f = useCurrentFrame();
  const { opacity, blur, scale, inP } = useEnterExit(dur);
  const chip = usePop(4);
  const side = def.layout === "side";
  const tilt = side
    ? `perspective(2200px) rotateY(${interpolate(inP, [0, 1], [24, 8])}deg) rotateX(${interpolate(inP, [0, 1], [8, 2])}deg)`
    : `perspective(2200px) rotateX(${interpolate(inP, [0, 1], [16, 0])}deg)`;
  const drift = interpolate(f, [0, dur], [0, side ? -10 : -6]);
  const num = `${String(index + 1).padStart(2, "0")} / ${String(count).padStart(2, "0")}`;

  return (
    <AbsoluteFill style={{ opacity, filter: `blur(${blur}px)` }}>
      {side ? (
        <>
          <div style={{ position: "absolute", left: 96, top: 250, width: 520, fontFamily, color: C.white }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: C.soft, letterSpacing: 3, marginBottom: 22, opacity: chip }}>{num}</div>
            <Chip p={chip}>{def.label}</Chip>
            <div style={{ marginTop: 30, fontSize: 70, fontWeight: 800, lineHeight: 1.06, letterSpacing: -1.5 }}>
              <Words text={def.headline ?? ""} delay={8} />
            </div>
            <div style={{ marginTop: 34, width: interpolate(chip, [0, 1], [0, 120]), height: 6, borderRadius: 6, background: `linear-gradient(90deg, ${C.bright}, ${C.mint})` }} />
          </div>
          <div style={{ position: "absolute", left: 650, top: 160 + drift, transform: `${tilt} scale(${scale})`, transformOrigin: "left center" }}>
            <Browser def={def} clip={clip} dur={dur} width={1150} />
          </div>
        </>
      ) : (
        <>
          <div style={{ position: "absolute", left: 0, right: 0, top: 46, display: "flex", alignItems: "center", justifyContent: "center", gap: 22, fontFamily, color: C.white }}>
            <Chip p={chip}>{def.label}</Chip>
            <div style={{ fontSize: 54, fontWeight: 800, letterSpacing: -1 }}>
              <Words text={def.headline ?? ""} delay={6} />
            </div>
          </div>
          <div style={{ position: "absolute", left: (1920 - 1440) / 2, top: 150 + drift, transform: `${tilt} scale(${scale})`, transformOrigin: "center top" }}>
            <Browser def={def} clip={clip} dur={dur} width={1440} />
          </div>
        </>
      )}
      <Sweep />
    </AbsoluteFill>
  );
}
