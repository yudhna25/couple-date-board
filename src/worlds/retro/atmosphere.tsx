import React from 'react';
import { AtmosphereScene, type AtmosphereProps } from '../atmosphere';

// Sunset tape nostalgia, seen over a receding wire horizon.
export function Atmosphere(props: AtmosphereProps) {
  return <AtmosphereScene world="retro" {...props}>
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" focusable="false">
      <path d="M345 150A160 160 0 0 1 655 150ZM342 165H658V181H342ZM348 198H652V210H348Z" fill="var(--sun)" />
      <path d="M359 228H641L632 240H368ZM385 258H615L598 270H402ZM428 288H572L548 300H452Z" fill="var(--hot)" />
      <path d="M0 785H1000M0 810H1000M0 850H1000M0 910H1000M0 995H1000M500 785L0 1000M500 785L180 1000M500 785L380 1000M500 785L620 1000M500 785L820 1000M500 785L1000 1000" fill="none" stroke="var(--violet)" strokeWidth="2" opacity=".7" />
      {[80,220,850].map((y,i) => <g key={y} transform={`translate(0 ${y})`}>
        <path data-atmosphere-loop="noise" style={{ animationDelay: `${-i*1.1}s` }} d="M0 0H230m70 0h380m80 0h240M0 4H1000" fill="none" stroke="var(--ink)" strokeWidth="1" opacity=".15" />
      </g>)}
    </svg>
  </AtmosphereScene>;
}
