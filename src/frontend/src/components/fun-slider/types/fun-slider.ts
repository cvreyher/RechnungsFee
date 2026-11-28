import type { ComponentProps, ReactNode } from "react";

export type FunSliderPhase =
  | "idle"
  | "dragging"
  | "pending"
  | "success"
  | "error";

export type FunSliderMood =
  | "idle"
  | "eager"
  | "happy"
  | "focus"
  | "proud"
  | "sad";

export interface FunSliderSpark {
  id: number;
  shape: "heart" | "star";
  /** Offset from the track's start edge (the right in RTL). */
  left: string;
  dx: string;
  dy: string;
  rot: string;
  delay: string;
  tone: string;
}

export interface FunSliderProps
  extends Omit<
    ComponentProps<"button">,
    | "children"
    | "onClick"
    | "onPointerCancel"
    | "onPointerDown"
    | "onPointerMove"
    | "onPointerUp"
    | "type"
  > {
  /** The prompt on the track, e.g. `"Slide to publish"`. */
  label: string;
  /** Shown in the filled track while `onConfirm` runs. */
  pendingLabel: ReactNode;
  /** Shown with a check mark once `onConfirm` resolves. */
  successLabel: ReactNode;
  /** Shown on the track when `onConfirm` rejects. */
  errorLabel: string;
  /**
   * Runs once the thumb reaches the end, or on Enter. Resolve with a short
   * detail to show after the success label, e.g. a commit hash.
   */
  onConfirm: () => Promise<string | undefined | void>;
  /** Share of the track the thumb must cross before letting go confirms. */
  threshold?: number;
  /** Screen reader hint for the gesture. */
  hint?: string;
  /** Classes on the track. */
  className?: string;
}

export interface FunSliderOptions {
  disabled: boolean;
  threshold: number;
  onConfirm: FunSliderProps["onConfirm"];
}

export interface FunSliderPromptProps {
  label: string;
  errorLabel: string;
  phase: FunSliderPhase;
  disabled: boolean;
  /** Thumb travel in px from the start edge. */
  x: number;
  width: number;
  rtl: boolean;
  /** Letters are fading back in after the thumb sprang home. */
  returning: boolean;
  /** Where the thumb sprang home from, in px. */
  returnFrom: number;
}

export interface FunSliderTrailProps {
  phase: FunSliderPhase;
  rtl: boolean;
}

export interface FunSliderStatusProps {
  phase: FunSliderPhase;
  pendingLabel: ReactNode;
  successLabel: ReactNode;
  detail: string;
}

export interface FunSliderFaceProps {
  mood: FunSliderMood;
  /** Opacity of the cheeks, 0 to 1. */
  blush: number;
}
