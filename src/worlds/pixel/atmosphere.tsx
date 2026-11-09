import React from 'react';
import { AtmosphereScene, type AtmosphereProps } from '../atmosphere';

// A little game sky: stepped clouds and pinprick stars.
export function Atmosphere(props: AtmosphereProps) {
  return <AtmosphereScene world="pixel" {...props}>
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" focusable="false">
      {[[70,155],[620,75],[750,855]].map(([x,y],i) => <g key={i} transform={`translate(${x} ${y})`}>
        <path data-atmosphere-loop="cloud" style={{ animationDelay:`${-i*3.1}s` }} d="M0 16H16V0H48V-16H80V0H112V16H128V32H0Z" fill="var(--water)" opacity=".55" />
      </g>)}
      {[[90,65],[340,110],[550,220],[880,160],[140,900],[360,815],[600,950],[930,920]].map(([x,y],i) => <g key={i} transform={`translate(${x} ${y})`}>
        <path data-atmosphere-loop="twinkle" style={{ animationDelay:`${-i*.6}s` }} d="M-4-12H4V-4H12V4H4V12H-4V4H-12V-4H-4Z" fill={i%2 ? 'var(--sun)' : 'var(--hot)'} />
      </g>)}
    </svg>
  </AtmosphereScene>;
}
