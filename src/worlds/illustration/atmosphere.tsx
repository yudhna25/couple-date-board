import React from 'react';
import { AtmosphereScene, type AtmosphereProps } from '../atmosphere';

// Warm paper and loose pen strokes: a quiet, handmade welcome.
export function Atmosphere(props: AtmosphereProps) {
  return <AtmosphereScene world="illustration" {...props}>
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" focusable="false">
      <path d="M80 90h2m84 38h3m190-64h2m192 115h3m203-82h2m108 80h3M45 810h3m172 85h2m129-56h3m160 100h2m130-113h3m181 82h2m88-70h3" stroke="var(--earth)" strokeWidth="2" opacity=".3" />
      {[[95,165],[330,100],[760,200],[890,95],[180,855],[810,900]].map(([x,y],i) => <g key={i} transform={`translate(${x} ${y})`}>
        <path data-atmosphere-loop="float" style={{ animationDelay: `${-i*1.7}s` }} d="M0 6C-26-10-20-26-8-22Q0-20 1-13C14-34 39-16 19 2L1 20Z" fill="none" stroke={i%2 ? 'var(--hot)' : 'var(--earth)'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>)}
    </svg>
  </AtmosphereScene>;
}
