import { type RefObject, useEffect, useRef } from "react";

import {
  STEPPER_SWEEP_KEYFRAMES,
  STEPPER_SWEEP_LOOP_MS,
  STEPPER_SWEEP_MS,
} from "../constants/stepper";
import type { StepperSweepOptions } from "../types/stepper";

/**
 * Runs the band of bright dots across a fill. It plays when `active` turns
 * true, not on mount, so a stepper that loads halfway through stays still.
 */
export function useStepperSweep(
  ref: RefObject<HTMLElement | null>,
  { active, loop = false }: StepperSweepOptions
) {
  const wasActive = useRef(active);

  useEffect(() => {
    const turnedOn = active && !wasActive.current;
    wasActive.current = active;
    const element = ref.current;
    if (
      !(element?.animate && active && (turnedOn || loop)) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const animation = element.animate(STEPPER_SWEEP_KEYFRAMES, {
      delay: turnedOn ? 150 : 0,
      duration: loop ? STEPPER_SWEEP_LOOP_MS : STEPPER_SWEEP_MS,
      easing: "ease-out",
      iterations: loop ? Number.POSITIVE_INFINITY : 1,
    });
    return () => animation.cancel();
  }, [active, loop, ref]);
}
