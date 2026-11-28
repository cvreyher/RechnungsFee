import { type RefObject, useLayoutEffect, useState } from "react";

import {
  STEPPER_RAIL_GAP_PX,
  STEPPER_RAIL_INDICATOR_PX,
  STEPPER_RAIL_MIN_CONNECTOR_PX,
  STEPPER_RAIL_TITLE_GAP_PX,
} from "../constants/stepper";
import type { StepperRailFit } from "../types/stepper";

/**
 * Whether every rail title fits next to its circle. The titles keep their
 * full text while folded, so their natural width is readable either way and
 * the answer never flips back and forth. It starts out fitting, because
 * server-rendered HTML paints before anything can measure, and folded titles
 * there would flash on every page load. `ready` turns on a frame after the
 * first measurement, so whatever that measurement decides snaps into place
 * instead of animating on mount. It measures again when the list resizes or
 * its titles change.
 */
export function useRailFit(
  ref: RefObject<HTMLOListElement | null>
): StepperRailFit {
  const [fit, setFit] = useState<StepperRailFit>({
    fits: true,
    ready: false,
  });

  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) {
      return;
    }
    const measure = () => {
      const titles = [
        ...list.querySelectorAll<HTMLElement>("[data-rail-title]"),
      ];
      const count = titles.length;
      const needed =
        titles.reduce(
          (sum, title) =>
            sum +
            (title.firstElementChild?.scrollWidth ?? 0) +
            STEPPER_RAIL_TITLE_GAP_PX +
            STEPPER_RAIL_INDICATOR_PX,
          0
        ) +
        Math.max(count - 1, 0) *
          (STEPPER_RAIL_MIN_CONNECTOR_PX + 2 * STEPPER_RAIL_GAP_PX);
      const fits = needed <= list.clientWidth;
      setFit((current) =>
        current.fits === fits ? current : { ...current, fits }
      );
    };
    measure();
    const frame = requestAnimationFrame(() => {
      setFit((current) =>
        current.ready ? current : { ...current, ready: true }
      );
    });
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(list);
    // New steps or longer titles change the content without changing the
    // list's box, so watch the content too.
    const mutationObserver = new MutationObserver(measure);
    mutationObserver.observe(list, {
      characterData: true,
      childList: true,
      subtree: true,
    });
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [ref]);

  return fit;
}
