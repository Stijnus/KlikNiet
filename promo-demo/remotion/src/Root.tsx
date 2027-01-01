import { Composition } from "remotion";
import { Main, FULL_DURATION_FRAMES } from "./Main";
import { Main60s, SHORT_DURATION_FRAMES } from "./Main60s";

export const Root = () => {
  return (
    <>
      <Composition
        id="KlikNietPromoFull"
        component={Main}
        durationInFrames={FULL_DURATION_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{}}
      />

      <Composition
        id="KlikNietPromoFullLandscape"
        component={Main}
        durationInFrames={FULL_DURATION_FRAMES}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{}}
      />

      <Composition
        id="KlikNietPromoShort"
        component={Main60s}
        durationInFrames={SHORT_DURATION_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{}}
      />
    </>
  );
};
