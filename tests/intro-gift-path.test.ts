import { expect, it } from 'vitest';
import { createGiftPaths, interpolateGiftPath, giftFlip } from '@/components/preloader/gift-path';
import { introLayout } from '@/lib/intro-layout';
import { fillStrip } from '@/lib/silk-ribbon';

it.each([[320,568],[375,812],[768,1024],[812,375],[1440,900]])('keeps the silk clear of the full title through fly, wrap, knot and tug at %sx%s', (vw,vh) => {
  const frames = createGiftPaths(vw,vh);
  const title = introLayout(vw,vh).title;
  const output = frames.front.fly.map(p => [...p] as [number,number,number]);
  for (const [from,to] of [[frames.front.fly,frames.front.land], [frames.front.land,frames.front.wrap], [frames.front.wrap,frames.front.tug], [frames.front.tug,frames.front.loose]]) {
    for(let k=0;k<=20;k++) {
      interpolateGiftPath(from,to,k/20,output);
      const strip = fillStrip(output,{width:frames.width,twist:Math.PI*2.5,segments:160,phase:k*.2});
      for(let i=0;i<strip.positions.length;i+=3) {
        const x=strip.positions[i], y=strip.positions[i+1];
        expect(x > title.x && x < title.x+title.w && y > title.y && y < title.y+title.h, `silk at ${x},${y}`).toBe(false);
      }
      for(let i=0;i<strip.indices.length;i+=3) {
        const a=strip.indices[i]*3,b=strip.indices[i+1]*3,c=strip.indices[i+2]*3;
        const xs=[strip.positions[a],strip.positions[b],strip.positions[c]];
        const ys=[strip.positions[a+1],strip.positions[b+1],strip.positions[c+1]];
        expect(Math.min(...xs)<title.x+title.w && Math.max(...xs)>title.x && Math.min(...ys)<title.y+title.h && Math.max(...ys)>title.y).toBe(false);
      }
    }
  }
});
it('morphs into exact canvas-local hero control points without replacing frame storage', () => {
  const frames = createGiftPaths(375,812);
  const output = frames.front.wrap.map(p => [...p] as [number,number,number]);
  const tuples = [...output];
  const hero: [number,number,number][] = [[-10,100,1],[50,110,2],[160,90,3],[280,95,4],[390,120,5]];
  interpolateGiftPath(frames.front.loose,hero,1,output);
  expect(output).toEqual(hero); output.forEach((p,i)=>expect(p).toBe(tuples[i]));
  interpolateGiftPath(frames.front.loose,frames.front.guest,1,output);
  expect(output.every(p=>p[1]>812 && p[2]<0)).toBe(true);
});
it('computes FLIP with top-left translation and independent scales, or a centred fade target', () => {
  expect(giftFlip({x:20,y:100,w:300,h:180},{x:40,y:50,w:150,h:120})).toEqual({x:20,y:-50,scaleX:.5,scaleY:2/3});
  expect(giftFlip({x:20,y:100,w:300,h:180},null)).toEqual({x:0,y:0,scaleX:1,scaleY:1});
});
