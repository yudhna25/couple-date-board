export const INTRO_BEATS = { land: 4.2, ribbon: 5.9 } as const;

export function flightSeconds(desktop: boolean): 0.95 | 1.25 {
  return desktop ? 0.95 : 1.25;
}

export function pullSeconds(desktop: boolean): 1.6 | 1.0 {
  return desktop ? 1.6 : 1.0;
}

export function introDuration(opts: { desktop: boolean; ribbon: boolean }): number {
  const total = opts.ribbon
    ? INTRO_BEATS.ribbon + pullSeconds(opts.desktop)
    : INTRO_BEATS.land + flightSeconds(opts.desktop);
  return Math.round(total * 100) / 100;
}
