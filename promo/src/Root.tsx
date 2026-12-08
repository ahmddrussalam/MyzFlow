import { Composition } from "remotion";
import { Promo } from "./Promo";
import { H, W } from "./theme";
import timeline from "./timeline.json";

export function RemotionRoot() {
  return <Composition id="MyzFlowPromo" component={Promo} durationInFrames={timeline.durationInFrames} fps={timeline.fps} width={W} height={H} />;
}
