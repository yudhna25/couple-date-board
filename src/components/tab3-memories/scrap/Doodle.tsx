import React from 'react';

/** Hand-drawn decorations for scrapbook pages: one stroke weight, ink outline, flat fill. */
export const DOODLES = {
  heart: { label: 'Trái tim', fill: '#FC322A' },
  star: { label: 'Ngôi sao', fill: '#FFD366' },
  sparkle: { label: 'Lấp lánh', fill: '#FFD366' },
  flower: { label: 'Bông hoa', fill: '#FF9EB5' },
  tape: { label: 'Băng dính', fill: '#A7D8F0' },
  arrow: { label: 'Mũi tên', fill: 'none' },
  squiggle: { label: 'Nét nguệch ngoạc', fill: 'none' },
  stamp: { label: 'Tem thư', fill: '#FFFCF3' },
} as const;

export type DoodleKey = keyof typeof DOODLES;

export function Doodle({ name, color }: { name: string; color?: string }) {
  const d = DOODLES[name as DoodleKey] || DOODLES.heart;
  const fill = color || d.fill;
  const ink = '#221429';
  const common = { stroke: ink, strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'star':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 4l5.8 12.3 13.4 1.7-9.9 9.3 2.6 13.3L24 34.1 12.1 40.6l2.6-13.3-9.9-9.3 13.4-1.7z" fill={fill} {...common} />
        </svg>
      );
    case 'sparkle':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 3c2 12 5 15 21 21-16 6-19 9-21 21-2-12-5-15-21-21 16-6 19-9 21-21z" fill={fill} {...common} />
        </svg>
      );
    case 'flower':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="24" cy="13" rx="7" ry="10" transform={`rotate(${a} 24 24)`} fill={fill} {...common} />
          ))}
          <circle cx="24" cy="24" r="6" fill="#FFD366" {...common} />
        </svg>
      );
    case 'tape':
      return (
        <svg viewBox="0 0 64 24" aria-hidden="true">
          <path d="M3 4l3 3-3 3 3 3-3 3 3 3-3 2h58l-3-3 3-3-3-3 3-3-3-3 3-3-3-2z" fill={fill} opacity="0.85" {...common} strokeWidth={1.6} />
        </svg>
      );
    case 'arrow':
      return (
        <svg viewBox="0 0 64 32" aria-hidden="true">
          <path d="M4 24c14-14 30-16 50-10" fill="none" {...common} stroke={color || ink} strokeWidth={3} />
          <path d="M46 6l10 8-12 5" fill="none" {...common} stroke={color || ink} strokeWidth={3} />
        </svg>
      );
    case 'squiggle':
      return (
        <svg viewBox="0 0 64 20" aria-hidden="true">
          <path d="M3 12c6-10 10 10 16 0s10 10 16 0 10 10 16 0 8 6 10 4" fill="none" {...common} stroke={color || '#7F5BFD'} strokeWidth={3.4} />
        </svg>
      );
    case 'stamp':
      return (
        <svg viewBox="0 0 48 56" aria-hidden="true">
          <path
            d="M4 4h40v48H4z"
            fill={fill}
            {...common}
            strokeDasharray="3 3"
          />
          <path d="M24 38s-9-5.2-9-11.6A4.8 4.8 0 0 1 24 24a4.8 4.8 0 0 1 9 2.4C33 32.8 24 38 24 38z" fill="#FC322A" {...common} />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 42S6 31.6 6 18.8A9.6 9.6 0 0 1 24 14a9.6 9.6 0 0 1 18 4.8C42 31.6 24 42 24 42z" fill={fill} {...common} />
        </svg>
      );
  }
}
