import { Composition } from "remotion";
import { Main } from "./Main";
import { Main60s } from "./Main60s";

export const Root = () => {
  return (
    <>
      <Composition
        id="KlikNietPromoFull"
        component={Main}
        durationInFrames={2970}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{}}
      />
      <Composition
        id="KlikNietPromoFullLandscape"
        component={Main}
        durationInFrames={2970}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{}}
      />
      <Composition
        id="KlikNietPromoShort"
        component={Main60s}
        durationInFrames={1560}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{}}
      />
      <Composition
        id="KlikNietPromoShortLandscape"
        component={Main60s}
        durationInFrames={1560}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{}}
      />
    </>
  );
};
