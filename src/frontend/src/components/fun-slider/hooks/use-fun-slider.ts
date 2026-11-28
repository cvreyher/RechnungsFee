import {
  type PointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  FUN_SLIDER_ERROR_HOLD_MS,
  FUN_SLIDER_LETTER_FADE_MS,
  FUN_SLIDER_LOCK_IN_MS,
  FUN_SLIDER_MAX_TILT,
  FUN_SLIDER_NUDGE,
  FUN_SLIDER_RETURN_MS,
  FUN_SLIDER_THUMB,
} from "../constants/fun-slider";
import type { FunSliderOptions, FunSliderPhase } from "../types/fun-slider";

interface DragState {
  start: number;
  from: number;
  last: number;
  moved: boolean;
}

/** Thumb travel, phase and pointer handling for `FunSlider`. */
export function useFunSlider({
  disabled,
  threshold,
  onConfirm,
}: FunSliderOptions) {
  const control = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);
  const settleTilt = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nudge = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [width, setWidth] = useState(0);
  // Right-to-left layouts run the track from right to left.
  const [rtl, setRtl] = useState(false);
  const [x, setX] = useState(0);
  const [phase, setPhase] = useState<FunSliderPhase>("idle");
  const [detail, setDetail] = useState("");
  // Lean into the drag, proportional to how fast the thumb moves.
  const [tilt, setTilt] = useState(0);
  // The happy lock-in face plays first, then it settles into watching.
  const [lockedIn, setLockedIn] = useState(false);
  // Where the thumb sprang home from, to time each letter's return.
  const [returnFrom, setReturnFrom] = useState(0);
  const [returning, setReturning] = useState(false);

  useLayoutEffect(() => {
    const node = control.current;
    if (!node) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry?.contentRect.width ?? 0);
      setRtl(getComputedStyle(node).direction === "rtl");
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (phase !== "pending") {
      setLockedIn(false);
      return;
    }
    const timer = setTimeout(() => setLockedIn(true), FUN_SLIDER_LOCK_IN_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(
    () => () => {
      clearTimeout(settleTilt.current);
      clearTimeout(nudge.current);
    },
    []
  );

  useEffect(() => {
    if (!returning) {
      return;
    }
    const timer = setTimeout(
      () => setReturning(false),
      FUN_SLIDER_RETURN_MS + FUN_SLIDER_LETTER_FADE_MS + 50
    );
    return () => clearTimeout(timer);
  }, [returning]);

  useEffect(() => {
    if (phase !== "error") {
      return;
    }
    const timer = setTimeout(() => setPhase("idle"), FUN_SLIDER_ERROR_HOLD_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  const max = Math.max(0, width - FUN_SLIDER_THUMB);
  const progress = max > 0 ? x / max : 0;
  const locked = disabled || phase !== "idle";

  const springHome = (from: number) => {
    setReturnFrom(from);
    setReturning(true);
    setX(0);
  };

  const confirm = () => {
    setPhase("pending");
    setX(max);
    onConfirm()
      .then((result) => {
        setDetail(typeof result === "string" ? result : "");
        setPhase("success");
      })
      .catch(() => {
        springHome(max);
        setPhase("error");
      });
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (locked || event.button !== 0) {
      return;
    }
    // A new press takes over from a click's pending spring-back.
    clearTimeout(nudge.current);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      start: event.clientX,
      from: x,
      last: event.clientX,
      moved: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current;
    if (!current) {
      return;
    }
    const delta = (event.clientX - current.start) * (rtl ? -1 : 1);
    if (!current.moved && Math.abs(delta) < 3) {
      return;
    }
    current.moved = true;
    const velocity = event.clientX - current.last;
    current.last = event.clientX;
    setTilt(
      Math.max(
        -FUN_SLIDER_MAX_TILT,
        Math.min(FUN_SLIDER_MAX_TILT, velocity * 2.5)
      )
    );
    clearTimeout(settleTilt.current);
    settleTilt.current = setTimeout(() => setTilt(0), 90);
    setPhase("dragging");
    setX(Math.min(max, Math.max(0, current.from + delta)));
  };

  const onPointerUp = () => {
    const current = drag.current;
    drag.current = null;
    if (!current) {
      return;
    }
    if (!current.moved) {
      // A plain click only hints at the gesture.
      setX(FUN_SLIDER_NUDGE);
      nudge.current = setTimeout(() => springHome(FUN_SLIDER_NUDGE), 160);
      return;
    }
    if (progress >= threshold) {
      confirm();
      return;
    }
    setPhase("idle");
    springHome(x);
  };

  const onPointerCancel = () => {
    drag.current = null;
    setPhase("idle");
    springHome(x);
  };

  return {
    control,
    phase,
    x,
    max,
    progress,
    width,
    rtl,
    tilt,
    detail,
    lockedIn,
    locked,
    returning,
    returnFrom,
    confirm,
    handlers: { onPointerCancel, onPointerDown, onPointerMove, onPointerUp },
  };
}
