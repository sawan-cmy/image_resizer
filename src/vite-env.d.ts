/// <reference types="vite/client" />

declare module "react-compare-image" {
  import type { ComponentType } from "react";

  const ReactCompareImage: ComponentType<{
    leftImage: string;
    rightImage: string;
    sliderLineColor?: string;
    handleSize?: number;
  }>;

  export default ReactCompareImage;
}

declare module "*.css";
declare module "*?url" {
  const url: string;
  export default url;
}
