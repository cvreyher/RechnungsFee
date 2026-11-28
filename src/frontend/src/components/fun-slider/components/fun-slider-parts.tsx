"use client";

import { Shimmer } from "../../shimmer/components/shimmer";
import { cn } from "cn";
import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";

import {
  FUN_SLIDER_ERASE_GAP,
  FUN_SLIDER_EYE_ANIMATIONS,
  FUN_SLIDER_EYES,
  FUN_SLIDER_HOP_DELAYS,
  FUN_SLIDER_MOUTHS,
  FUN_SLIDER_OPEN_MOUTHS,
  FUN_SLIDER_SPARKS,
  FUN_SLIDER_THUMB,
} from "../constants/fun-slider";
import { funSliderReturnDelay, funSliderSegments } from "../lib/fun-slider";
import type {
  FunSliderFaceProps,
  FunSliderPhase,
  FunSliderPromptProps,
  FunSliderSpark,
  FunSliderStatusProps,
  FunSliderTrailProps,
} from "../types/fun-slider";

/** The thumb's little face; cheeks get rosier the further you drag. */
function FunSliderFace({ mood, blush }: FunSliderFaceProps) {
  return (
    <svg
      aria-hidden="true"
      className="size-6 overflow-visible"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.6}
      viewBox="0 0 20 20"
    >
      <g className="fill-pink-400 stroke-none transition-opacity duration-200" opacity={blush}>
        <ellipse cx="4.9" cy="11.8" rx="1.5" ry="0.9" />
        <ellipse cx="15.1" cy="11.8" rx="1.5" ry="0.9" />
      </g>
      <path
        className={cn("origin-center [transform-box:fill-box]", FUN_SLIDER_EYE_ANIMATIONS[mood])}
        d={FUN_SLIDER_EYES[mood]}
      />
      <path
        d={FUN_SLIDER_MOUTHS[mood]}
        fill={FUN_SLIDER_OPEN_MOUTHS.has(mood) ? "currentColor" : "none"}
      />
      {mood === "sad" ? (
        <path
          className="fun-slider-tear fill-sky-300 stroke-none"
          d="M14.6 10.4q0.9 1.3 0.9 1.9a0.9 0.9 0 0 1-1.8 0q0-0.6 0.9-1.9Z"
        />
      ) : null}
    </svg>
  );
}

/** The StepSlider thumb face with the little face on it. */
export function FunSliderKnob({
  mood,
  blush,
  phase,
  rtl,
  disabled,
}: FunSliderFaceProps & {
  phase: FunSliderPhase;
  rtl: boolean;
  disabled: boolean;
}) {
  return (
    <span
      className={cn(
        "flex size-full rotate-(--fun-slider-tilt) items-center justify-center rounded-full bg-linear-to-b from-white to-[#F2F2F2] text-violet-600 shadow-[0_0.0625rem_0.25rem_#28282840,0_0_0_0.0625rem_#1E1E1E0D] transition-[scale,rotate,box-shadow,color] duration-200 ease-out group-focus-visible/thumb:ring-[0.1875rem] group-focus-visible/thumb:ring-violet-500/40 motion-reduce:transition-none",
        phase === "idle" && !disabled && "fun-slider-hint",
        phase === "dragging" && "scale-[0.96]",
        // Squash from the end of the track so it never spills past it.
        phase === "pending" && cn("fun-slider-jelly", rtl ? "origin-left" : "origin-right"),
        phase === "success" &&
          cn("fun-slider-jump", rtl ? "origin-bottom-left" : "origin-bottom-right"),
        disabled && "text-[#1E1E1E80]",
      )}
    >
      {/* Remounts per mood so every change of expression boings. */}
      <span className="fun-slider-boing flex" key={mood}>
        <FunSliderFace blush={blush} mood={mood} />
      </span>
    </span>
  );
}

/**
 * The prompt, under the trail so a fast flick never shows letters on top of
 * it. Letters puff away as the thumb reaches them and come back toward the
 * start as it springs home.
 */
export function FunSliderPrompt({
  label,
  errorLabel,
  phase,
  disabled,
  x,
  width,
  rtl,
  returning,
  returnFrom,
}: FunSliderPromptProps) {
  // Letters repeat, so each one is keyed by its position in the label.
  const letters = funSliderSegments(label).map((letter, index) => ({
    letter,
    id: `${index}:${letter}`,
  }));
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  // Centre of each letter from the track's start edge (the right in RTL).
  const [centers, setCenters] = useState<number[]>([]);

  useLayoutEffect(() => {
    setCenters(
      letterRefs.current.map((node) => {
        if (!node) {
          return 0;
        }
        const center = node.offsetLeft + node.offsetWidth / 2;
        return rtl ? width - center : center;
      }),
    );
  }, [label, width, rtl]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "absolute inset-0 flex items-center justify-center gap-1.5 ps-8 text-sm tracking-[-0.01em] text-[#1E1E1E80] dark:text-white/45",
        (phase === "pending" || phase === "success") && "opacity-0",
        phase === "error" && "text-destructive dark:text-destructive",
      )}
    >
      {phase === "error" ? (
        // Rolls in once the trail has retracted, never on top of it.
        <span className="fun-slider-roll-in [animation-delay:200ms]">{errorLabel}</span>
      ) : (
        // Letters fading back in are their own layers, which the shimmer's
        // background-clip text can't paint, so it pauses until they're back.
        <Shimmer
          className="min-w-0 truncate"
          duration={2.4}
          paused={disabled || phase !== "idle" || returning || x > 0}
        >
          {letters.map(({ letter, id }, index) => {
            const center = centers[index] ?? 0;
            const erased = x > 0 && center < x + FUN_SLIDER_THUMB + FUN_SLIDER_ERASE_GAP;
            return (
              <span
                className={cn(
                  "inline-block whitespace-pre transition-[opacity,scale,filter] duration-200 ease-out motion-reduce:transition-none",
                  erased && "scale-50 opacity-0 blur-[2px]",
                )}
                key={id}
                ref={(node) => {
                  letterRefs.current[index] = node;
                }}
                style={{
                  transitionDelay: `${x === 0 ? funSliderReturnDelay(center, returnFrom) : 0}ms`,
                }}
              >
                {letter}
              </span>
            );
          })}
        </Shimmer>
      )}
    </div>
  );
}

/** Violet fill with the StepSlider's dot grid, ending at the thumb. */
export function FunSliderTrail({ phase, rtl }: FunSliderTrailProps) {
  return (
    <div
      aria-hidden="true"
      className="fun-slider-trail absolute inset-y-0 start-0 overflow-hidden rounded-full bg-linear-to-b from-violet-500 to-violet-600 shadow-[inset_0_0.0625rem_0_#FFFFFF33]"
    >
      <span className="absolute inset-0 bg-[radial-gradient(circle,#FFFFFF2E_0.75px,transparent_1.25px)] bg-size-[0.375rem_0.375rem] bg-center" />
      {phase === "pending" ? (
        <span
          className={cn(
            "fun-slider-sweep absolute inset-0 bg-[radial-gradient(circle,#FFFFFFE6_0.9px,transparent_1.4px)] [mask-image:linear-gradient(90deg,transparent,#000_50%,transparent)] bg-size-[0.375rem_0.375rem] bg-center [mask-size:30%_100%] [mask-position:-60%_0] [mask-repeat:no-repeat] motion-reduce:hidden",
            // The sweep runs toward the end of the track.
            rtl && "-scale-x-100",
          )}
        />
      ) : null}
      {/* A ring of bright dots spreads from the thumb, then from the middle on success. */}
      {phase === "pending" || phase === "success" ? (
        <span
          className={cn(
            "fun-slider-ripple-mask fun-slider-ripple absolute inset-0 bg-[radial-gradient(circle,#FFFFFF_0.9px,transparent_1.5px)] bg-size-[0.375rem_0.375rem] bg-center opacity-0 motion-reduce:hidden",
            phase === "success" && "[--fun-slider-ripple-at:50%]",
            phase === "pending" &&
              (rtl ? "[--fun-slider-ripple-at:0%]" : "[--fun-slider-ripple-at:100%]"),
          )}
          key={phase}
        />
      ) : null}
    </div>
  );
}

/** Status line inside the full fill; each new line rolls up into place. */
export function FunSliderStatus({
  phase,
  pendingLabel,
  successLabel,
  detail,
}: FunSliderStatusProps) {
  if (phase !== "pending" && phase !== "success") {
    return null;
  }
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 flex items-center justify-center overflow-hidden ps-4 pe-10 text-sm font-medium text-white"
    >
      {phase === "success" ? (
        <span className="fun-slider-roll-in flex min-w-0 items-center gap-2" key="success">
          <svg
            aria-hidden="true"
            className="size-4 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2.4}
            viewBox="0 0 16 16"
          >
            <path
              className="fun-slider-check"
              d="M3.5 8.5 6.6 11.4 12.5 4.8"
              pathLength={1}
              strokeDasharray={1}
            />
          </svg>
          <span className="min-w-0 truncate">{successLabel}</span>
          {detail ? (
            <span className="shrink-0 font-mono text-xs text-white/60">{detail}</span>
          ) : null}
        </span>
      ) : (
        <span
          className="fun-slider-roll-in flex min-w-0 items-center gap-2 [animation-delay:150ms]"
          key="pending"
        >
          <span className="min-w-0 truncate">{pendingLabel}</span>
          <span className="flex shrink-0 gap-0.5 pt-1">
            {FUN_SLIDER_HOP_DELAYS.map((delay) => (
              <span
                className="fun-slider-hop size-1 rounded-full bg-white"
                key={delay}
                style={{ animationDelay: delay }}
              />
            ))}
          </span>
        </span>
      )}
    </div>
  );
}

function Spark({ shape }: Pick<FunSliderSpark, "shape">) {
  return (
    <svg aria-hidden="true" className="size-2.5" viewBox="0 0 12 12">
      <path
        d={
          shape === "heart"
            ? "M6 10.6S1 7.6 1 4.3A2.6 2.6 0 0 1 6 3a2.6 2.6 0 0 1 5 1.3c0 3.3-5 6.3-5 6.3Z"
            : "M6 0.5 7.3 4.7 11.5 6 7.3 7.3 6 11.5 4.7 7.3 0.5 6 4.7 4.7Z"
        }
        fill="currentColor"
      />
    </svg>
  );
}

/** Hearts and sparkles that float off once it has landed. */
export function FunSliderSparks() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 motion-reduce:hidden">
      {FUN_SLIDER_SPARKS.map((spark) => (
        <span
          className={cn("fun-slider-float absolute top-1/2 -ms-1.25 -mt-1.25", spark.tone)}
          key={spark.id}
          style={
            {
              insetInlineStart: spark.left,
              animationDelay: spark.delay,
              "--dx": spark.dx,
              "--dy": spark.dy,
              "--rot": spark.rot,
            } as CSSProperties
          }
        >
          <Spark shape={spark.shape} />
        </span>
      ))}
    </div>
  );
}

/** Screen reader hint and live status for the slider. */
export function FunSliderAnnouncer({
  hintId,
  hint,
  phase,
  pendingLabel,
  successLabel,
  errorLabel,
}: Omit<FunSliderStatusProps, "detail"> & {
  hintId: string;
  hint: string;
  errorLabel: string;
}) {
  return (
    <>
      <span className="sr-only" id={hintId}>
        {hint}
      </span>
      <span aria-live="polite" className="sr-only" role="status">
        {phase === "pending" ? pendingLabel : null}
        {phase === "success" ? successLabel : null}
        {phase === "error" ? errorLabel : null}
      </span>
    </>
  );
}
