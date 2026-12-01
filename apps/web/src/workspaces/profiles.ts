// The device profiles' widths as player settings (design doc, "Device profiles"; Milestone 4 plan, step 4), free of
// the DOM: the width at which Tablet starts and the width at which Desktop starts.
import { PROFILE_WIDTHS, type ProfileWidths } from '@stonemind/workspace';

/** The widths a player can choose, in CSS pixels: from a small phone's to a large monitor's. */
export const WIDTH_LIMITS = { min: 320, max: 3840 } as const;

/** Why widths can't be used, in words, or null when they can. */
export function checkWidths(widths: { readonly tablet: number; readonly desktop: number }): string | null {
  const { tablet, desktop } = widths;
  const { min, max } = WIDTH_LIMITS;
  if (!Number.isInteger(tablet) || !Number.isInteger(desktop)) return 'The widths are whole numbers of pixels.';
  if (tablet < min || desktop > max) return `The widths are between ${min} and ${max} pixels.`;
  if (tablet >= desktop) return 'Tablet starts at a smaller width than Desktop.';
  return null;
}

/** The widths saved as text, or the defaults if there are none or they can't be used. */
export function parseWidths(text: string | null): ProfileWidths {
  if (text === null) return PROFILE_WIDTHS;
  try {
    const v = JSON.parse(text) as Record<string, unknown>;
    const widths = { tablet: v['tablet'] as number, desktop: v['desktop'] as number };
    return checkWidths(widths) === null ? widths : PROFILE_WIDTHS;
  } catch {
    return PROFILE_WIDTHS;
  }
}

/** The widths as text to save, or null for the defaults (nothing to save). */
export function writeWidths(widths: ProfileWidths): string | null {
  if (widths.tablet === PROFILE_WIDTHS.tablet && widths.desktop === PROFILE_WIDTHS.desktop) return null;
  return JSON.stringify({ tablet: widths.tablet, desktop: widths.desktop });
}
