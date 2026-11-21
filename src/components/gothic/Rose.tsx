import React, { useId } from 'react';

export type RoseState = 'bud' | 'bud-lit' | 'open' | 'now' | 'black';

const PETAL = 'M0 0C-6.5-2-8.4-10.5-2.8-13.6C-1-14.5 1-14.5 2.8-13.6C8.4-10.5 6.5-2 0 0Z';

function ring(count: number, scale: number, rotation: number, cls: string): string {
  return Array.from({ length: count }, (_, i) =>
    `<path class="p ${cls}" d="${PETAL}" transform="rotate(${rotation + i * 360 / count}) scale(${scale})"/>`,
  ).join('');
}

/** Static SVG shared with the intro's HTML scene. */
export function roseInner(stem = true, glowId?: string): string {
  const glow = glowId
    ? `<defs><radialGradient id="${glowId}"><stop offset="0" stop-opacity=".95"/><stop offset=".45" stop-opacity=".45"/><stop offset="1" stop-opacity="0"/></radialGradient></defs>`
    : '';
  return glow + `<g class="r-glow"><circle cx="0" cy="-4" r="17" fill="${glowId ? `url(#${glowId})` : 'none'}"/></g>`
    + (stem ? '<path class="stem" d="M0 6C1 11-1 15 .5 21M.4 13.5l3.4-2.2M-.2 17.6l-3-1.6"/>' : '')
    + `<g class="r-bud">
      <path class="s" d="M-4.5 2.5C-7 0-7.5-3-9.5-4.5M4.5 2.5C7 0 7.5-3 9.5-4.5"/>
      <path class="p" d="M0-12.5C4.2-8.4 6-4.3 6-.8A6 6 0 0 1-6-.8C-6-4.3-4.2-8.4 0-12.5Z"/>
      <path class="s" d="M0-12.5C-1.6-7-1-2.6 2 1.2"/>
    </g>
    <g class="r-open" transform="translate(0 -4)">
      <g class="ring-o">${ring(5, 1, 0, 'o')}</g>
      <g class="ring-m">${ring(3, 0.74, 36, 'm')}</g>
      <g class="ring-i"><circle class="p" r="6.4"/></g>
      <path class="r-core" d="M.2.3C1.7-.2 2.2 1.9.6 2.7-1.8 3.9-3.8.9-2.6-1.6-1.3-4.4 3-4.8 4.5-1.9 5.9.9 4.2 4.9.8 5.6"/>
    </g>`;
}

export function Rose({ state, stem = true, className }: { state: RoseState; stem?: boolean; className?: string }): React.JSX.Element {
  const glowId = useId();
  return (
    <svg
      className={className ? `rose ${className}` : 'rose'}
      viewBox="-20 -22 40 44"
      data-state={state}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: roseInner(stem, glowId) }}
    />
  );
}
