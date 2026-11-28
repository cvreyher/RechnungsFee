import type { FunSliderMood, FunSliderSpark } from "../types/fun-slider";

/** Thumb size in px (matches `size-8`, like the StepSlider thumb). */
export const FUN_SLIDER_THUMB = 32;
/** How far a plain click nudges the thumb to hint at the gesture. */
export const FUN_SLIDER_NUDGE = 28;
export const FUN_SLIDER_THRESHOLD = 0.85;
export const FUN_SLIDER_ERROR_HOLD_MS = 1400;
export const FUN_SLIDER_HOP_DELAYS = ["0ms", "120ms", "240ms"] as const;
export const FUN_SLIDER_MAX_TILT = 16;
/** Letters vanish this far ahead of the thumb's right edge, in px. */
export const FUN_SLIDER_ERASE_GAP = 6;
/** The thumb's spring-home transition in fun-slider.css. */
export const FUN_SLIDER_RETURN_MS = 300;
/**
 * The trail stays hidden for its first px of travel, then fades in, so a
 * sliver of it never peeks out beside the thumb as it lands.
 */
export const FUN_SLIDER_FILL_HIDDEN_PX = 6;
export const FUN_SLIDER_FILL_FADE_PX = 12;
/** Matches the letters' `duration-200` fade. */
export const FUN_SLIDER_LETTER_FADE_MS = 200;
/**
 * Labels written only in scripts whose letters stand apart, which can puff
 * away letter by letter. Anything else goes word by word.
 */
export const FUN_SLIDER_SEPARATE_LETTERS =
  /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Armenian}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Common}\p{Script=Inherited}]*$/u;
/** Matches `.fun-slider-jelly`. */
export const FUN_SLIDER_LOCK_IN_MS = 520;

export const FUN_SLIDER_EYES: Record<FunSliderMood, string> = {
  idle: "M7 8.2v1.4M13 8.2v1.4",
  eager: "M5.4 7.3 8.2 9 5.4 10.7M14.6 7.3 11.8 9l2.8 1.7",
  happy: "M5.8 9.6Q7 7.8 8.2 9.6M11.8 9.6Q13 7.8 14.2 9.6",
  // Glancing left at the status line while it works.
  focus: "M6.2 8.4v1.4M12.2 8.4v1.4",
  proud: "M5.8 9.6Q7 7.8 8.2 9.6M11.8 9.6Q13 7.8 14.2 9.6",
  // Worried brows (inner ends up) over droopy dot eyes.
  sad: "M5.6 7.5 7.9 6.8M14.4 7.5 12.1 6.8M7 9.1v1.1M13 9.1v1.1",
};

export const FUN_SLIDER_MOUTHS: Record<FunSliderMood, string> = {
  idle: "M8.6 12.3Q10 13.5 11.4 12.3",
  eager: "M8.7 11.8h2.6Q11.3 13.9 10 13.9T8.7 11.8Z",
  happy: "M8.2 12Q10 14.8 11.8 12",
  focus: "M9.1 12.8a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0-1.8 0",
  proud: "M8 11.6h4Q12 14.8 10 14.8T8 11.6Z",
  sad: "M8.6 13.6Q10 12.3 11.4 13.6",
};

/** Moods whose mouth is drawn open and filled. */
export const FUN_SLIDER_OPEN_MOUTHS: ReadonlySet<FunSliderMood> = new Set([
  "eager",
  "proud",
]);

/** Open eyes blink now and then; at rest they also glance at the track. */
export const FUN_SLIDER_EYE_ANIMATIONS: Partial<Record<FunSliderMood, string>> =
  {
    idle: "fun-slider-idle-eyes",
    focus: "fun-slider-blink",
  };

/** Hearts and sparkles that float off the slider once it lands. */
export const FUN_SLIDER_SPARKS: readonly FunSliderSpark[] = [
  { id: 1, shape: "heart", left: "10%", dx: "-8px", dy: "-34px", rot: "-18deg", delay: "0ms", tone: "text-pink-400" },
  { id: 2, shape: "star", left: "20%", dx: "4px", dy: "26px", rot: "40deg", delay: "60ms", tone: "text-amber-300" },
  { id: 3, shape: "heart", left: "31%", dx: "6px", dy: "-42px", rot: "12deg", delay: "120ms", tone: "text-violet-400" },
  { id: 4, shape: "star", left: "42%", dx: "-6px", dy: "-30px", rot: "-30deg", delay: "30ms", tone: "text-sky-300" },
  { id: 5, shape: "heart", left: "50%", dx: "0px", dy: "-48px", rot: "0deg", delay: "90ms", tone: "text-pink-400" },
  { id: 6, shape: "star", left: "58%", dx: "8px", dy: "24px", rot: "35deg", delay: "150ms", tone: "text-violet-400" },
  { id: 7, shape: "heart", left: "68%", dx: "-4px", dy: "-38px", rot: "-10deg", delay: "40ms", tone: "text-amber-300" },
  // Three hearts puff out of the thumb at the top of its jump.
  { id: 8, shape: "heart", left: "calc(100% - 16px)", dx: "-16px", dy: "-40px", rot: "-24deg", delay: "210ms", tone: "text-pink-400" },
  { id: 9, shape: "heart", left: "calc(100% - 16px)", dx: "2px", dy: "-50px", rot: "6deg", delay: "250ms", tone: "text-pink-300" },
  { id: 10, shape: "star", left: "calc(100% - 16px)", dx: "14px", dy: "-34px", rot: "30deg", delay: "290ms", tone: "text-amber-300" },
];
