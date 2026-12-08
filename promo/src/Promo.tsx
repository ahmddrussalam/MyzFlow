import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from "remotion";
import { Cta, Hook, Intro, Mobile, Sweep } from "./Cards";
import { plain, scenes } from "./narration";
import { Background, Captions, Progress } from "./parts";
import { ScreenScene } from "./ScreenScene";
import raw from "./timeline.json";

type Item = {
  key: string;
  from: number;
  dur: number;
  voiceAt: number;
  speech: number;
  voice: { src: string; start: number; len: number } | null;
  clip: { start: number; end: number } | null;
};
type Timeline = { fps: number; durationInFrames: number; mode: string; music: string | null; scenes: Item[] };
// Written by scripts/prepare.ts; the JSON's inferred type is too narrow (no voice yet = null).
const timeline = raw as unknown as Timeline;

const cards = { hook: Hook, intro: Intro, mobile: Mobile, cta: Cta } as const;

/** Background music sits low, and lower still while someone is speaking. */
function musicVolume(f: number, total: number, items: Item[]) {
  const fade = Math.min(interpolate(f, [0, 30], [0, 1], { extrapolateRight: "clamp" }), interpolate(f, [total - 60, total], [1, 0], { extrapolateLeft: "clamp" }));
  let duck = 0;
  for (const it of items) {
    const a = it.from + it.voiceAt;
    const b = a + Math.round(it.speech * timeline.fps);
    // 8-frame ramps around each spoken part
    duck = Math.max(duck, interpolate(f, [a - 8, a, b, b + 8], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  }
  return fade * (0.32 - 0.2 * duck);
}

export function Promo() {
  const items = timeline.scenes;
  const total = timeline.durationInFrames;
  const screens = scenes.filter((s) => s.kind === "screen");
  return (
    <AbsoluteFill style={{ backgroundColor: "#031a18" }}>
      <Background />
      {items.map((it, i) => {
        const def = scenes.find((s) => s.key === it.key)!;
        const speechFrames = Math.round(it.speech * timeline.fps);
        const Card = cards[it.key as keyof typeof cards];
        return (
          <Sequence key={it.key} from={it.from} durationInFrames={it.dur} name={`${i + 1}. ${it.key}`}>
            {def.kind === "screen" && it.clip ? (
              <ScreenScene def={def} clip={it.clip} dur={it.dur} index={screens.indexOf(def)} count={screens.length} />
            ) : Card ? (
              <>
                <Card say={plain(def.say)} dur={it.dur} voiceAt={it.voiceAt} speechFrames={speechFrames} />
                {i > 0 && <Sweep />}
              </>
            ) : null}
            <Captions text={def.sub ?? plain(def.say)} startAt={it.voiceAt} speech={it.speech} />
          </Sequence>
        );
      })}
      {items.map((it) =>
        it.voice ? (
          <Sequence key={`v-${it.key}`} from={it.from + it.voiceAt} durationInFrames={Math.ceil(it.voice.len * timeline.fps) + 2} name={`voice ${it.key}`}>
            <Audio
              src={staticFile(it.voice.src)}
              trimBefore={Math.round(it.voice.start * timeline.fps)}
              trimAfter={Math.round((it.voice.start + it.voice.len) * timeline.fps)}
            />
          </Sequence>
        ) : null,
      )}
      {timeline.music && <Audio src={staticFile(timeline.music)} loop volume={(f) => musicVolume(f, total, items)} />}
      <Progress total={total} />
    </AbsoluteFill>
  );
}
