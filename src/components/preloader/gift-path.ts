import { introLayout, type Box } from '@/lib/intro-layout';
import type { RibbonPoint } from '@/lib/silk-ribbon';

/** All allocation happens on layout/beat boundaries, never in the choreography. */
export function createGiftPaths(vw: number, vh: number) {
  const l = introLayout(vw, vh), b = l.board;
  const width = Math.max(64, Math.min(116, vw * .075));
  const left = b.x - width, right = b.x + b.w + width;
  const bottom = l.ribbonH.y + l.ribbonH.h / 2;
  const cross = l.ribbonV.x + l.ribbonV.w / 2;
  const top = b.y - width * 1.5;
  const wrap: RibbonPoint[] = [[left,bottom,20],[right,bottom,35],[right,top,-20],[cross,top,20],[cross,bottom,45]];
  const land: RibbonPoint[] = wrap.map(p => [p[0],bottom,p[2]]);
  const fly: RibbonPoint[] = land.map((p,i) => [-vw-width-i*width,bottom+width,p[2]]);
  const tug: RibbonPoint[] = wrap.map((p,i) => [p[0]-(i===4?8:0),p[1]+(i===4?6:0),p[2]+(i===4?12:0)]);
  const loose: RibbonPoint[] = tug.map((p,i) => [p[0]+(i===4?width*.4:0),p[1]+(i===4?width*.4:0),p[2]]);
  const guest: RibbonPoint[] = wrap.map((p,i) => [p[0],vh+width*2+i*15,-width]);
  const backWrap: RibbonPoint[] = [[cross,bottom,-60],[cross,top,-60],[left,top,-60],[left,bottom,-60],[right,bottom,-60]];
  return { width, front:{fly,land,wrap,tug,loose,guest}, back:{fly:backWrap.map(p=>[p[0]-vw*2,p[1],p[2]] as RibbonPoint),wrap:backWrap,guest} };
}

export function interpolateGiftPath(from: RibbonPoint[], to: RibbonPoint[], progress: number, output: RibbonPoint[]) {
  const t = Math.max(0, Math.min(1, progress));
  for (let i=0;i<output.length;i++) for(let k=0;k<3;k++) output[i][k] = t === 1 ? to[i][k] : from[i][k] + (to[i][k]-from[i][k])*t;
}

export function giftFlip(board: Box, target: Box | null) {
  return target ? {x:target.x-board.x,y:target.y-board.y,scaleX:target.w/board.w,scaleY:target.h/board.h} : {x:0,y:0,scaleX:1,scaleY:1};
}

/** Resample by polyline arc length at a handoff boundary, retaining endpoints. */
export function resampleGiftPath(points: RibbonPoint[], count: number): RibbonPoint[] {
  if (points.length === count) return points.map(p => [...p]);
  const distances = [0];
  for (let i=1;i<points.length;i++) distances[i] = distances[i-1]+Math.hypot(...points[i].map((v,k)=>v-points[i-1][k]));
  const total = distances.at(-1)!;
  let segment = 1;
  return Array.from({length:count}, (_,i) => {
    const distance = total*i/(count-1);
    while (segment < points.length-1 && distances[segment] < distance) segment++;
    const span = distances[segment]-distances[segment-1];
    const t = span ? (distance-distances[segment-1])/span : 0;
    return points[segment-1].map((v,k)=>v+(points[segment][k]-v)*t) as RibbonPoint;
  });
}

/** Partly visible signs land within the viewport; fully offscreen signs fade. */
export function visibleGiftTarget(target: Box | null, width: number, height: number): Box | null {
  if (!target || ![target.x,target.y,target.w,target.h].every(Number.isFinite) || target.w<=0 || target.h<=0 ||
      target.x+target.w<=0 || target.y+target.h<=0 || target.x>=width || target.y>=height) return null;
  const w = Math.min(target.w,width), h = Math.min(target.h,height);
  return {x:Math.max(0,Math.min(width-w,target.x)),y:Math.max(0,Math.min(height-h,target.y)),w,h};
}
