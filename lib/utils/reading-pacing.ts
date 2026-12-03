/**
 * Content-aware reading-speed timing (~200 WPM) so every line is completely
 * revealed and comfortably readable before transitioning, without feeling slow.
 */
export function computeReadableHoldSec(
  text: string,
  options?: { minSec?: number; maxSec?: number; wpm?: number }
): number {
  const minSec = options?.minSec ?? 1.25;
  const maxSec = options?.maxSec ?? 3.5;
  const wpm = options?.wpm ?? 200;

  const words = text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const rawSec = (words / wpm) * 60 + 0.45;
  return Math.max(minSec, Math.min(maxSec, Number(rawSec.toFixed(2))));
}

