export const OUT = 'cubic-bezier(.22,1,.36,1)';
export const SOFT = 'cubic-bezier(.2,.8,.2,1)';

export function svg(view: string, content: string, cls = 'art'): string {
  return `<svg class="${cls}" viewBox="${view}" aria-hidden="true">${content}</svg>`;
}

export function at(cls: string, x: number, y: number, w: number, h: number, content = ''): string {
  return `<div class="at ${cls}" style="--x:${x}px;--y:${y}px;--w:${w}px;--h:${h}px">${content}</div>`;
}

export function mascot(src: string, cls = ''): string {
  return `<img class="mascot ${cls}" src="${src}" alt="" draggable="false" decoding="async">`;
}

export function atTime(offset: number, opacity: number, transform: string, easing?: string): Keyframe {
  return { offset, opacity, transform, easing };
}
