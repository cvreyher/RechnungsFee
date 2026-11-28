import type { ComponentProps, ReactNode, Ref } from "react";

export type StepperVariant = "rail" | "segments" | "list" | "dots";

/**
 * Which steps can be clicked: `back` only completed ones, `free` every step,
 * `none` no step (a read-only progress display).
 */
export type StepperNavigation = "back" | "free" | "none";

export type StepperStepState = "complete" | "current" | "upcoming" | "error";

export interface StepperStep {
  /** Stable key for the step. */
  id: string;
  title: ReactNode;
  description?: ReactNode;
  /** Shown under the current step in the `list` variant. */
  content?: ReactNode;
  /** Marks the step as failed, whether it is behind or at the current step. */
  error?: boolean;
  /** Keeps the step from being clicked, whatever `navigation` allows. */
  disabled?: boolean;
}

export type StepperProps = Omit<
  ComponentProps<"nav">,
  "children" | "onChange"
> & {
  steps: readonly StepperStep[];
  /** Index of the current step. `steps.length` marks every step complete. */
  value: number;
  /** Called with the index of a clicked step. */
  onValueChange?: (index: number) => void;
  variant?: StepperVariant;
  navigation?: StepperNavigation;
  /** Shows the current step as working: a spinner, or a looping sweep. */
  loading?: boolean;
  /** Readout above the `segments` bar. Defaults to "Step 2 of 4". */
  formatProgress?: (step: number, total: number) => ReactNode;
};

export interface StepperVariantProps {
  steps: readonly StepperStep[];
  value: number;
  loading: boolean;
  /** Steps render buttons: the stepper takes clicks and navigation allows some. */
  interactive: boolean;
  isSelectable: (index: number) => boolean;
  onSelect: (index: number) => void;
  formatProgress: (step: number, total: number) => ReactNode;
}

export interface StepperIndicatorProps {
  index: number;
  state: StepperStepState;
  loading: boolean;
}

export interface StepperStepButtonProps {
  index: number;
  state: StepperStepState;
  /** The step at `value`, failed or not. Sets `aria-current`. */
  current: boolean;
  selectable: boolean;
  interactive: boolean;
  /** Gives a read-only step a disabled button so keyboard users can open its tooltip. */
  focusable?: boolean;
  onSelect: (index: number) => void;
  className?: string;
  children: ReactNode;
  title: ReactNode;
  /** Reads the title out when it is not visible, e.g. for a dot. */
  titleHidden?: boolean;
  /** Read out with the button, whose visible content is hidden from assistive tech. */
  description?: ReactNode;
}

export interface StepperSweepOptions {
  /** Plays once each time this turns true. */
  active: boolean;
  /** Repeats for as long as `active` stays true. */
  loop?: boolean;
}

export interface StepperTitleProps {
  state: StepperStepState;
  selectable: boolean;
  /** Clips instead of adding an ellipsis, for titles that fold open. */
  clip?: boolean;
  className?: string;
  children: ReactNode;
}

export interface StepperSegmentProps {
  state: StepperStepState;
  loading: boolean;
}

export interface StepperConnectorProps {
  filled: boolean;
  /** Runs a looping sweep over the empty track while the step before works. */
  pending: boolean;
}

export interface StepperPendingBandProps {
  active: boolean;
}

export interface StepperIconProps {
  className?: string;
}

export interface StepperCheckIconProps extends StepperIconProps {
  /** Draws the check in; off hides it. */
  drawn: boolean;
}

export interface StepperSweepBandProps {
  ref: Ref<HTMLSpanElement>;
}

export interface StepperRailFit {
  /** Every title fits beside its circle, so none needs to fold away. */
  fits: boolean;
  /** Set a frame after the first measurement; gates the fold transitions. */
  ready: boolean;
}

export interface StepperStepOverlayProps {
  index: number;
  selectable: boolean;
  onSelect: (index: number) => void;
  title: ReactNode;
  stateText: string | null;
  description?: ReactNode;
}
