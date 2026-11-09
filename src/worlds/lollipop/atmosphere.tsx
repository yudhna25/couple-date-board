import React from 'react';
import { AtmosphereScene, type AtmosphereProps } from '../atmosphere';

// Translucent candy bokeh, with soft edges rather than hard confetti.
export function Atmosphere(props: AtmosphereProps) {
  return <AtmosphereScene world="lollipop" {...props}>
    {[[5,8,110],[30,15,75],[68,4,140],[90,21,95],[8,80,150],[39,92,85],[72,86,120],[95,95,80]].map(([x,y,size],i) => <i key={i} data-atmosphere-loop="float" className="intro-atmosphere-bubble" style={{ left:`${x}%`, top:`${y}%`, width:`${size}px`, height:`${size}px`, animationDelay:`${-i*1.9}s`, '--bubble-color': ['var(--hot)','var(--sun)','var(--water)'][i%3] } as React.CSSProperties} />)}
  </AtmosphereScene>;
}
