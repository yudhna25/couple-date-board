import React from 'react';
import { AtmosphereScene, type AtmosphereProps } from '../atmosphere';

// A distant neon city: rain and a single patient scanner.
export function Atmosphere(props: AtmosphereProps) {
  return <AtmosphereScene world="cyberpunk" {...props}>
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" focusable="false">
      <g fill="none" stroke="var(--water)" strokeWidth="1.5">
        <path d="M0 900V795H60V850H110V745H155V710H175V745H210V825H270V770H330V900M650 900V810H700V725H735V690H745V725H785V845H830V770H870V820H935V745H980V900" />
        <path d="M0 910H1000M0 945H1000M0 990H1000M500 880L0 1000M500 880L200 1000M500 880L400 1000M500 880L600 1000M500 880L800 1000M500 880L1000 1000M128 770v28m18-28v28m570-47v28m18-28v28m213 0v30" opacity=".55" />
      </g>
      {[65,190,310,435,570,695,820,955].map((x,i) => <g key={x} transform={`translate(${x} ${i%2*95})`}>
        <path data-atmosphere-loop="rain" style={{ animationDelay: `${-i*.37}s` }} d="M0 0l-7 65" stroke="var(--water)" strokeWidth="1" opacity=".6" />
      </g>)}
      <path data-atmosphere-loop="scan" d="M0 30H1000" stroke="var(--hot)" strokeWidth="2" opacity=".35" />
    </svg>
  </AtmosphereScene>;
}
