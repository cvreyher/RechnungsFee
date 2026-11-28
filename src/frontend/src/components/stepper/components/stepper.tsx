"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../tooltip/components/tooltip";
import { cn } from "cn";
import { type ComponentType, useId, useRef } from "react";

import { STEPPER_EASE, STEPPER_STATE_LABELS, STEPPER_TOOLTIP_DELAY_MS } from "../constants/stepper";
import { useRailFit } from "../hooks/use-rail-fit";
import { useStepperSweep } from "../hooks/use-stepper-sweep";
import { canSelectStep, defaultFormatProgress, getStepState } from "../lib/stepper";
import type {
  StepperCheckIconProps,
  StepperConnectorProps,
  StepperIconProps,
  StepperIndicatorProps,
  StepperPendingBandProps,
  StepperProps,
  StepperSegmentProps,
  StepperStepButtonProps,
  StepperStepOverlayProps,
  StepperSweepBandProps,
  StepperTitleProps,
  StepperVariant,
  StepperVariantProps,
} from "../types/stepper";

const TRACK = "bg-[#1E1E1E12] shadow-[inset_0_0.0625rem_0.125rem_#1E1E1E0F] dark:bg-white/[0.08]";
const FILL = "bg-linear-to-b from-primary to-primary/85 shadow-[inset_0_0.0625rem_0_#FFFFFF33]";

function SweepBand({ ref }: StepperSweepBandProps) {
  return (
    <span
      className="absolute inset-0 bg-white/60 [mask-image:linear-gradient(90deg,transparent,#000_50%,transparent)] [mask-size:30%_100%] [mask-position:-60%_0] [mask-repeat:no-repeat] motion-reduce:hidden"
      data-slot="stepper-sweep"
      ref={ref}
    />
  );
}

function CheckIcon({ className, drawn }: StepperCheckIconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 16 16">
      <path
        className={cn(
          "transition-[stroke-dashoffset] duration-300",
          STEPPER_EASE,
          drawn ? "delay-100" : "duration-0",
        )}
        d="M3.5 8.5l3 3 6-7"
        pathLength={1}
        stroke="currentColor"
        strokeDasharray={1}
        strokeDashoffset={drawn ? 0 : 1}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.25}
      />
    </svg>
  );
}

function SpinnerIcon({ className }: StepperIconProps) {
  return (
    <svg className={cn("motion-safe:animate-spin", className)} fill="none" viewBox="0 0 16 16">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M14 8A6 6 0 0 0 8 2" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
    </svg>
  );
}

function AlertIcon({ className }: StepperIconProps) {
  return (
    <svg className={className} fill="none" viewBox="0 0 16 16">
      <path
        d="M8 4v4.5M8 11.5v.25"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={2.25}
      />
    </svg>
  );
}

function PendingBand({ active }: StepperPendingBandProps) {
  const ref = useRef<HTMLSpanElement>(null);
  useStepperSweep(ref, { active, loop: true });

  return (
    <span
      className={cn(
        "absolute inset-0 bg-primary/55 [mask-image:linear-gradient(90deg,transparent,#000_50%,transparent)] [mask-size:40%_100%] [mask-position:-60%_0] [mask-repeat:no-repeat] motion-reduce:hidden",
        !active && "hidden",
      )}
      ref={ref}
    />
  );
}

const CURRENT =
  "bg-linear-to-b from-white to-[#F2F2F2] text-foreground shadow-[0_0.0625rem_0.25rem_#28282840,0_0_0_0.0625rem_#1E1E1E0D] dark:from-[#3A3A40] dark:to-[#2C2C31] dark:shadow-[0_0.0625rem_0.25rem_#00000099,0_0_0_0.0625rem_#FFFFFF1A]";

function StepperIndicator({ index, state, loading }: StepperIndicatorProps) {
  const isComplete = state === "complete";
  const isSpinning = state === "current" && loading;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid size-7 shrink-0 place-items-center rounded-full text-xs font-medium tabular-nums transition-[color,box-shadow,background-color] duration-300",
        STEPPER_EASE,
        state === "upcoming" && cn(TRACK, "text-[#1E1E1E80] dark:text-white/45"),
        state === "current" && CURRENT,
        isComplete && "text-primary-foreground",
        state === "error" &&
          "bg-destructive/10 text-destructive shadow-[inset_0_0_0_0.0625rem_color-mix(in_oklab,var(--color-destructive)_45%,transparent)]",
      )}
      data-slot="stepper-indicator"
    >
      <span
        className={cn(
          "absolute inset-0 overflow-hidden rounded-full transition-[opacity,scale] duration-300",
          FILL,
          STEPPER_EASE,
          isComplete ? "scale-100 opacity-100" : "scale-50 opacity-0",
        )}
      />
      <span
        className={cn(
          "relative col-start-1 row-start-1 transition-opacity duration-150",
          (isComplete || isSpinning || state === "error") && "opacity-0",
        )}
      >
        {index + 1}
      </span>
      <CheckIcon className="relative col-start-1 row-start-1 size-3.5" drawn={isComplete} />
      {isSpinning ? <SpinnerIcon className="relative col-start-1 row-start-1 size-3.5" /> : null}
      {state === "error" ? (
        <AlertIcon className="relative col-start-1 row-start-1 size-3.5" />
      ) : null}
    </span>
  );
}

function StepperStepOverlay({
  index,
  selectable,
  onSelect,
  title,
  stateText,
  description,
}: StepperStepOverlayProps) {
  const descriptionId = useId();

  return (
    <>
      <button
        aria-describedby={description ? descriptionId : undefined}
        aria-disabled={selectable ? undefined : true}
        className={cn(
          "absolute inset-0 rounded-lg outline-none focus-visible:ring-[0.1875rem] focus-visible:ring-primary/40",
          selectable ? "cursor-pointer" : "cursor-default",
        )}
        onClick={() => {
          if (selectable) {
            onSelect(index);
          }
        }}
        type="button"
      >
        <span className="sr-only">
          {title}
          {stateText}
        </span>
      </button>
      {description ? (
        <span hidden id={descriptionId}>
          {description}
        </span>
      ) : null}
    </>
  );
}

function StepperStepButton({
  index,
  state,
  current,
  selectable,
  interactive,
  focusable = false,
  onSelect,
  className,
  children,
  title,
  titleHidden = false,
  description,
}: StepperStepButtonProps) {
  // A read-only step still gets a (disabled) button when it has a tooltip,
  // so keyboard users can reach it.
  const hasButton = interactive || focusable;
  const stateLabel = STEPPER_STATE_LABELS[state];
  const stateText = stateLabel ? `, ${stateLabel}` : null;

  // The step keeps the same element in every state, and in an interactive
  // stepper so does its button: it only turns aria-disabled once the step
  // can't be picked. Swapping elements would remount the step, cutting its
  // transitions short and dropping keyboard focus.
  return (
    <div
      aria-current={current ? "step" : undefined}
      className={cn("group/step relative rounded-lg", className)}
      data-selectable={selectable ? "" : undefined}
      data-state={state}
    >
      <div aria-hidden={hasButton ? true : undefined} className="contents">
        {children}
      </div>
      {hasButton ? (
        <StepperStepOverlay
          description={description}
          index={index}
          onSelect={onSelect}
          selectable={selectable}
          stateText={stateText}
          title={title}
        />
      ) : (
        <span className="sr-only">
          {titleHidden ? title : null}
          {stateText}
        </span>
      )}
    </div>
  );
}

function StepperTitle({ state, selectable, clip = false, className, children }: StepperTitleProps) {
  return (
    <span
      className={cn(
        "text-sm font-medium transition-colors duration-200",
        clip ? "overflow-hidden text-clip whitespace-nowrap" : "truncate",
        state === "upcoming" ? "text-muted-foreground" : "text-foreground",
        state === "error" && "text-destructive",
        selectable && "group-hover/step:text-primary",
        className,
      )}
    >
      {children}
    </span>
  );
}

function StepperRail({
  steps,
  value,
  loading,
  interactive,
  isSelectable,
  onSelect,
}: StepperVariantProps) {
  const focusIndex = Math.min(value, steps.length - 1);
  const listRef = useRef<HTMLOListElement>(null);
  const { fits, ready } = useRailFit(listRef);

  return (
    <TooltipProvider delay={STEPPER_TOOLTIP_DELAY_MS}>
      <ol
        className="group/rail flex w-full items-center gap-3"
        data-fit={fits ? "" : undefined}
        data-ready={ready ? "" : undefined}
        ref={listRef}
      >
        {steps.map((step, index) => {
          const state = getStepState(step, index, value);
          const selectable = isSelectable(index);
          const isLast = index === steps.length - 1;
          const isFocus = index === focusIndex;
          const hasTooltip = (!isFocus && !fits) || Boolean(step.description);

          return (
            <li
              className={cn("flex min-w-0 items-center gap-3", !isLast && "flex-auto")}
              key={step.id}
            >
              <Tooltip>
                <TooltipTrigger render={<div className="flex min-w-0" />}>
                  <StepperStepButton
                    className="-m-1 flex min-w-0 items-center p-1 text-start"
                    index={index}
                    current={index === value}
                    description={step.description}
                    focusable={hasTooltip}
                    interactive={interactive}
                    title={step.title}
                    titleHidden={!isFocus}
                    onSelect={onSelect}
                    selectable={selectable}
                    state={state}
                  >
                    <StepperIndicator index={index} loading={loading} state={state} />
                    {/* When the titles don't all fit, the ones away from the
                        current step fold away. The column opens from 0fr to
                        1fr so the connectors resize with it, and the title
                        only fades in once it has room, so it never shows
                        half cut off. Durations sit behind data-ready too: a
                        bare duration transitions every property, so the
                        first measurement would animate on mount. */}
                    <span
                      aria-hidden={isFocus ? undefined : true}
                      className={cn(
                        "grid min-w-0 group-data-ready/rail:transition-[grid-template-columns] group-data-ready/rail:duration-300 motion-reduce:transition-none",
                        STEPPER_EASE,
                        isFocus
                          ? "grid-cols-[1fr]"
                          : "grid-cols-[0fr] group-data-fit/rail:grid-cols-[1fr]",
                      )}
                    >
                      <span
                        className={cn(
                          "min-w-0 overflow-hidden group-data-ready/rail:transition-[opacity,translate] motion-reduce:transition-none",
                          STEPPER_EASE,
                          isFocus
                            ? "translate-x-0 opacity-100 group-data-ready/rail:delay-150 group-data-ready/rail:duration-200"
                            : "-translate-x-1 opacity-0 group-data-fit/rail:translate-x-0 group-data-fit/rail:opacity-100 group-data-ready/rail:duration-100",
                        )}
                      >
                        {/* The gap lives inside the clipped span so a folded
                            title takes no room at all. */}
                        <span className="flex flex-col ps-2.5" data-rail-title="">
                          <StepperTitle clip selectable={selectable} state={state}>
                            {step.title}
                          </StepperTitle>
                          {step.description ? (
                            <span className="text-muted-foreground hidden truncate text-xs @4xl:block">
                              {step.description}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </span>
                  </StepperStepButton>
                </TooltipTrigger>
                <TooltipContent hidden={!hasTooltip}>
                  <span className="block font-medium">{step.title}</span>
                  {step.description ? (
                    <span className="text-muted-foreground block">{step.description}</span>
                  ) : null}
                </TooltipContent>
              </Tooltip>
              {isLast ? null : (
                <RailConnector filled={index < value} pending={loading && index === value} />
              )}
            </li>
          );
        })}
      </ol>
    </TooltipProvider>
  );
}

function RailConnector({ filled, pending }: StepperConnectorProps) {
  const sweep = useRef<HTMLSpanElement>(null);
  useStepperSweep(sweep, { active: filled });

  return (
    <span
      aria-hidden="true"
      className={cn("relative h-1 min-w-6 flex-1 overflow-hidden rounded-full", TRACK)}
    >
      <PendingBand active={pending && !filled} />
      <span
        className={cn(
          "absolute inset-0 origin-left overflow-hidden rounded-full transition-transform duration-500 rtl:origin-right",
          FILL,
          STEPPER_EASE,
          filled ? "scale-x-100" : "scale-x-0",
        )}
      >
        <SweepBand ref={sweep} />
      </span>
    </span>
  );
}

function StepperSegments({
  steps,
  value,
  loading,
  interactive,
  isSelectable,
  onSelect,
  formatProgress,
}: StepperVariantProps) {
  const currentIndex = Math.min(value, steps.length - 1);

  return (
    <div className="flex w-full flex-col gap-2.5">
      <div aria-live="polite" className="flex items-baseline justify-between gap-4">
        <span className="truncate text-sm font-medium">{steps[currentIndex]?.title}</span>
        <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
          {formatProgress(currentIndex + 1, steps.length)}
        </span>
      </div>
      <ol className="flex gap-1">
        {steps.map((step, index) => {
          const state = getStepState(step, index, value);

          return (
            <li className="flex-1" key={step.id}>
              <StepperStepButton
                className="-my-1.5 block w-full py-1.5"
                index={index}
                current={index === value}
                interactive={interactive}
                title={step.title}
                titleHidden
                onSelect={onSelect}
                selectable={isSelectable(index)}
                state={state}
              >
                <Segment loading={loading} state={state} />
              </StepperStepButton>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Segment({ state, loading }: StepperSegmentProps) {
  const sweep = useRef<HTMLSpanElement>(null);
  const isCurrent = state === "current";
  useStepperSweep(sweep, { active: isCurrent, loop: isCurrent && loading });

  return (
    <span
      aria-hidden="true"
      className={cn("relative block h-2 overflow-hidden rounded-full", TRACK)}
    >
      <span
        className={cn(
          "absolute inset-0 origin-left overflow-hidden rounded-full transition-[scale,filter] duration-500 group-data-selectable/step:group-hover/step:brightness-110 rtl:origin-right",
          state === "error" ? "bg-destructive/70" : FILL,
          STEPPER_EASE,
          state === "upcoming" ? "scale-x-0" : "scale-x-100",
        )}
      >
        <SweepBand ref={sweep} />
      </span>
    </span>
  );
}

function StepperDots({
  steps,
  value,
  loading,
  interactive,
  isSelectable,
  onSelect,
}: StepperVariantProps) {
  return (
    <ol className="flex w-fit items-center">
      {steps.map((step, index) => {
        const state = getStepState(step, index, value);
        const selectable = isSelectable(index);

        return (
          <li key={step.id}>
            <StepperStepButton
              className="grid h-6 place-items-center px-1"
              index={index}
              current={index === value}
              interactive={interactive}
              title={step.title}
              titleHidden
              onSelect={onSelect}
              selectable={selectable}
              state={state}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "block h-1.5 rounded-full transition-[width,background-color] duration-300",
                  STEPPER_EASE,
                  state === "current"
                    ? "w-5 bg-primary"
                    : "w-1.5 group-data-selectable/step:group-hover/step:bg-primary/75",
                  state === "complete" && "bg-primary/40",
                  state === "upcoming" && "bg-[#1E1E1E26] dark:bg-white/20",
                  state === "error" && "bg-destructive",
                  state === "current" && loading && "motion-safe:animate-pulse",
                )}
              />
            </StepperStepButton>
          </li>
        );
      })}
    </ol>
  );
}

function StepperList({
  steps,
  value,
  loading,
  interactive,
  isSelectable,
  onSelect,
}: StepperVariantProps) {
  return (
    <ol className="flex flex-col">
      {steps.map((step, index) => {
        const state = getStepState(step, index, value);
        const selectable = isSelectable(index);
        const isLast = index === steps.length - 1;
        const isOpen = state !== "upcoming" && index === value;

        return (
          <li className={cn("relative flex flex-col", !isLast && "pb-5")} key={step.id}>
            {isLast ? null : (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute start-3 top-8 bottom-1 w-1 overflow-hidden rounded-full",
                  TRACK,
                )}
              >
                <span
                  className={cn(
                    "absolute inset-0 origin-top rounded-full transition-transform duration-500",
                    FILL,
                    STEPPER_EASE,
                    index < value ? "scale-y-100" : "scale-y-0",
                  )}
                />
              </span>
            )}
            <StepperStepButton
              className="-m-1 flex items-start gap-3 p-1 text-start"
              current={index === value}
              description={step.description}
              index={index}
              interactive={interactive}
              onSelect={onSelect}
              selectable={selectable}
              state={state}
              title={step.title}
            >
              <StepperIndicator index={index} loading={loading} state={state} />
              <span className="flex min-h-7 min-w-0 flex-col justify-center">
                <StepperTitle selectable={selectable} state={state}>
                  {step.title}
                </StepperTitle>
                {step.description ? (
                  <span className="text-muted-foreground text-xs">{step.description}</span>
                ) : null}
              </span>
            </StepperStepButton>
            {step.content ? (
              <div
                className={cn(
                  "grid ps-10 transition-[grid-template-rows,opacity] duration-300 motion-reduce:transition-none",
                  STEPPER_EASE,
                  isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                )}
                inert={!isOpen}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="pt-3">{step.content}</div>
                </div>
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

const VARIANTS: Record<StepperVariant, ComponentType<StepperVariantProps>> = {
  dots: StepperDots,
  list: StepperList,
  rail: StepperRail,
  segments: StepperSegments,
};

export function Stepper({
  steps,
  value,
  onValueChange,
  variant = "rail",
  navigation = "back",
  loading = false,
  formatProgress = defaultFormatProgress,
  className,
  "aria-label": ariaLabel = "Progress",
  ...props
}: StepperProps) {
  const Variant = VARIANTS[variant];
  const isSelectable = (index: number) =>
    onValueChange !== undefined && canSelectStep(steps[index], index, value, navigation);

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        // Only the rail reads its width (for descriptions). A container query
        // anywhere else would stop a fit-content parent from sizing to it.
        variant === "rail" && "@container",
        "w-full",
        className,
      )}
      data-slot="stepper"
      data-variant={variant}
      {...props}
    >
      <Variant
        formatProgress={formatProgress}
        interactive={onValueChange !== undefined && navigation !== "none"}
        isSelectable={isSelectable}
        loading={loading}
        onSelect={(index) => {
          if (isSelectable(index)) {
            onValueChange?.(index);
          }
        }}
        steps={steps}
        value={value}
      />
    </nav>
  );
}
