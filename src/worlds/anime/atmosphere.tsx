import React from 'react';
import { AtmosphereScene, type AtmosphereProps } from '../atmosphere';

// A soft manga sky, with petals suspended around the gift.
export function Atmosphere(props: AtmosphereProps) {
  return <AtmosphereScene world="anime" {...props}>
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" focusable="false">
      {[[80,100],[270,180],[510,70],[710,150],[900,230],[120,810],[450,910],[860,850]].map(([x,y],i) => <g key={i} transform={`translate(${x} ${y})`}>
        <path data-atmosphere-loop="petal" style={{ animationDelay: `${-i*1.3}s` }} d="M0 0Q-24-5-19-24L-7-20 0-30Q19-14 0 0Z" fill={i%3 ? 'var(--hot)' : 'var(--sun)'} />
      </g>)}
    </svg>
  </AtmosphereScene>;
}
