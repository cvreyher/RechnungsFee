"use client";

import { cn } from "cn";
import { useId } from "react";

import { FUN_SLIDER_THRESHOLD } from "../constants/fun-slider";
import { useFunSlider } from "../hooks/use-fun-slider";
import {
  funSliderBlush,
  funSliderGeometry,
  funSliderMood,
} from "../lib/fun-slider";
import type { FunSliderProps } from "../types/fun-slider";
import {
  FunSliderAnnouncer,
  FunSliderKnob,
  FunSliderPrompt,
  FunSliderSparks,
  FunSliderStatus,
  FunSliderTrail,
} from "./fun-slider-parts";

/**
 * Slide-to-confirm in the style of the StepSlider, with a face on the thumb
 * that reacts as you drag. Drag it to the end (or press Enter) and the violet
 * fill becomes the progress bar until `onConfirm` settles.
 */
export function FunSlider({
  label,
  pendingLabel,
  successLabel,
  errorLabel,
  onConfirm,
  threshold = FUN_SLIDER_THRESHOLD,
  hint = "Drag to the end, or press Enter",
  disabled = false,
  className,
  "aria-label": ariaLabel,
  ...thumbProps
}: FunSliderProps) {
  const hintId = useId();
  const slider = useFunSlider({ disabled, threshold, onConfirm });
  const { phase, rtl } = slider;
  const mood = funSliderMood(
    phase,
    slider.progress,
    threshold,
    slider.lockedIn
  );

  return (
    <div
      className={cn(
        "h-10 rounded-full bg-[#F1F1F2] p-1 shadow-[inset_0_0.0625rem_0.125rem_#1E1E1E0F] dark:bg-white/[0.06]",
        phase === "error" && "fun-slider-shake",
        phase === "success" && "fun-slider-pop",
        disabled && "opacity-50",
        className
      )}
      data-slot="fun-slider"
    >
      <div
        className="fun-slider-track relative h-full touch-none select-none"
        data-phase={phase}
        data-slot="fun-slider-track"
        ref={slider.control}
        style={funSliderGeometry(slider)}
      >
        <FunSliderPrompt
          disabled={disabled}
          errorLabel={errorLabel}
          label={label}
          phase={phase}
          returnFrom={slider.returnFrom}
          returning={slider.returning}
          rtl={rtl}
          width={slider.width}
          x={slider.x}
        />
        <FunSliderTrail phase={phase} rtl={rtl} />
        <FunSliderStatus
          detail={slider.detail}
          pendingLabel={pendingLabel}
          phase={phase}
          successLabel={successLabel}
        />
        {phase === "success" ? <FunSliderSparks /> : null}

        {/* The thumb stays to the end, watching while it works and jumping
            when it lands. */}
        <button
          {...thumbProps}
          aria-busy={phase === "pending" || undefined}
          aria-describedby={hintId}
          aria-disabled={slider.locked || undefined}
          aria-label={ariaLabel ?? label}
          className={cn(
            "group/thumb fun-slider-thumb-x absolute start-0 top-0 size-8 cursor-grab rounded-full outline-none active:cursor-grabbing disabled:cursor-not-allowed",
            slider.locked && "cursor-default active:cursor-default"
          )}
          data-slot="fun-slider-thumb"
          disabled={disabled}
          onClick={(event) => {
            // Pointer clicks are handled as drags. Keyboard activation
            // (`detail === 0`) confirms directly.
            if (event.detail === 0 && !slider.locked) {
              slider.confirm();
            }
          }}
          {...slider.handlers}
          type="button"
        >
          <FunSliderKnob
            blush={funSliderBlush(mood, phase, slider.progress)}
            disabled={disabled}
            mood={mood}
            phase={phase}
            rtl={rtl}
          />
        </button>
      </div>

      <FunSliderAnnouncer
        errorLabel={errorLabel}
        hint={hint}
        hintId={hintId}
        pendingLabel={pendingLabel}
        phase={phase}
        successLabel={successLabel}
      />
    </div>
  );
}
