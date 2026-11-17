export const INTRO_BEATS = {
  board: 0,
  title: 0.35,
  couple: 0.9,
  toss: 3.0,
  land: 3.3,
  ribbon: 5.0,
} as const;

export type IntroBeat = keyof typeof INTRO_BEATS;

export function flightSeconds(desktop: boolean): 0.95 | 1.25 {
  return desktop ? 0.95 : 1.25;
}

export function pullSeconds(desktop: boolean): 1.6 | 1.0 {
  return desktop ? 1.6 : 1.0;
}

export type IntroScript = 'manga';

/** Beat start times for a world's intro script; the manga panels take until 4.2 s before the board flies. */
export function introBeats(script?: IntroScript): { land: number; ribbon: number } & Partial<Record<IntroBeat, number>> {
  return script === 'manga' ? { land: 4.2, ribbon: 5.9 } : INTRO_BEATS;
}

export function introDuration(opts: { desktop: boolean; ribbon: boolean; script?: IntroScript }): number {
  const beats = introBeats(opts.script);
  const total = opts.ribbon
    ? beats.ribbon + pullSeconds(opts.desktop)
    : beats.land + flightSeconds(opts.desktop);
  return Math.round(total * 100) / 100;
}
