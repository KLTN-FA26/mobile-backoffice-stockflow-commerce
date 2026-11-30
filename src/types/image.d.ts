// Metro resolves an imported PNG to an asset reference that `Image` takes as its `source`.
declare module "*.png" {
  import type { ImageSourcePropType } from "react-native";

  const source: ImageSourcePropType;
  export default source;
}
