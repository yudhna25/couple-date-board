import type { IntroSignature } from '@/worlds/types';
import type { Act } from '../acts';

export interface MangaLine { text: string; kind: 'sfx' | 'line'; at: number }
export interface MangaPanelEntry { panel: 1 | 2 | 3 | 4; at: number; until: number; sfx: MangaLine[] }

/** Spec §4.1 (script v2): four panels, then the board flies at introBeats('manga').land. */
export const MANGA_SCRIPT: readonly MangaPanelEntry[] = [
  { panel: 1, at: 0, until: 1.0, sfx: [{ text: 'チラッ', kind: 'sfx', at: 0.45 }] },
  { panel: 2, at: 1.0, until: 2.0, sfx: [{ text: '…ん？', kind: 'line', at: 1.5 }] },
  { panel: 3, at: 2.0, until: 3.0, sfx: [{ text: 'ドキッ♡', kind: 'sfx', at: 2.4 }, { text: '…見た？', kind: 'line', at: 2.65 }] },
  { panel: 4, at: 3.0, until: 4.2, sfx: [{ text: 'きゅん♡', kind: 'sfx', at: 3.6 }] },
];

const BORDER_MS = 180;
const INK_MS = 360;

/** A panel's frame draws itself, then its art inks in right to left (manga reading order), then its SFX pop. */
export function panelActs(entry: MangaPanelEntry, sig: IntroSignature): { border: Act; art: Act; sfx: Act[] } {
  const at = Math.round(entry.at * 1000);
  const pop = sig.overshoot > 0 ? 1 + Math.max(0.12, sig.overshoot * 4) : 1.12;
  return {
    border: {
      keyframes: [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      options: { duration: BORDER_MS, delay: at, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'both' },
    },
    art: {
      keyframes: [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0)' }],
      options: { duration: INK_MS, delay: at + BORDER_MS, easing: 'steps(3, end)', fill: 'both' },
    },
    sfx: entry.sfx.map((line) => ({
      keyframes: [
        { opacity: 0, scale: '0.4', rotate: line.kind === 'sfx' ? '-8deg' : '0deg' },
        { opacity: 1, scale: `${pop}`, offset: 0.6 },
        { opacity: 1, scale: '1', rotate: '0deg' },
      ],
      options: { duration: 220, delay: Math.round(line.at * 1000), easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'both' },
    })),
  };
}
