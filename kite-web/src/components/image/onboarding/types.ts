import { Layer } from "@/lib/types/image.gen";
import { ImageMenuTab } from "../editor/ImageMenu";

export type OnboardingTrack = "basic" | "advanced";

export interface OnboardingCategory {
  id: string;
  title: string;
  docIndexPath: string;
}

export interface OnboardingTarget {
  selector: string;
  fallbackSelector?: string;
  menuTab?: ImageMenuTab;
  selectCanvas?: boolean;
  layerType?: Layer["type"];
  anyLayer?: boolean;
  openAdvanced?: boolean;
  preferredSide?: "right" | "left" | "bottom" | "top";
}

export interface OnboardingSection {
  id: string;
  categoryId: string;
  inBasic: boolean;
  title: string;
  docPath: string;
  body: string;
  details?: string;
  target: OnboardingTarget;
}
