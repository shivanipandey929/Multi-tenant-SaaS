import confetti from 'canvas-confetti';

export function triggerCompletionCelebration() {
  try {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    confetti({
      particleCount: 48,
      spread: 60,
      origin: { y: 0.72 },
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore confetti failures in headless/non-canvas environments
  }
}
