import { Composition } from "remotion";
import { Main } from "./Main";

export const Root = () => {
  return (
    <>
      <Composition
        id="KlikNietPromo"
        component={Main}
        durationInFrames={5400} // 3 minutes at 30fps — trimmed in editing
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{}}
      />
      <Composition
        id="KlikNietPromoLandscape"
        component={Main}
        durationInFrames={5400}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{}}
      />
    </>
  );
};
