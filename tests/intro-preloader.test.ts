import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as React from 'react';
import gsap from 'gsap';
import { registerHeroHandoff } from '@/lib/hero-handoff';
import { SilkRibbon, type SilkRibbonHandle, type SilkRibbonProps } from '@/components/silk/SilkRibbon';

const hooks = vi.hoisted(() => ({ cursor:0, slots:[] as any[], effects:[] as (()=>void)[] }));
vi.mock('react', async original => {
  const actual = await original<typeof import('react')>();
  return {...actual,
    useRef(initial:unknown) { const i=hooks.cursor++; return hooks.slots[i] ?? (hooks.slots[i]={current:initial}); },
    useState(initial:unknown) { const i=hooks.cursor++; const state=hooks.slots[i] ?? (hooks.slots[i]={value:initial}); return [state.value,(v:unknown)=>{state.value=v;}]; },
    useLayoutEffect(effect:()=>void, deps:unknown[]) { const i=hooks.cursor++; const old=hooks.slots[i]; if(!old || deps.some((d,k)=>!Object.is(d,old.deps[k]))) hooks.effects.push(()=>{old?.cleanup?.();hooks.slots[i]={deps,cleanup:effect()};}); },
  };
});
import { Preloader } from '@/components/preloader/Preloader';

type Element = React.ReactElement<Record<string,any>>;
class Node {
  opacity=1; scale=1; scaleX=0; scaleY=0; x=0; y=0; rotation=0; xPercent=0;
  clientWidth=375; clientHeight=812;
  style: Record<string,any> = {opacity:'',overflow:'',setProperty(name:string,value:string){this[name]=value;}};
  dataset:Record<string,string>={};
  focus=vi.fn(); isConnected=true;
  textContent='';
  decode=()=>Promise.resolve();
  getBoundingClientRect=()=>({left:0,top:0,width:this.clientWidth,height:this.clientHeight});
  querySelector(s:string){return getNode(s);}
  querySelectorAll(s:string){return s.split(',').flatMap(key=> key.trim()==='.intro-string' ? [getNode('.string0'),getNode('.string1')] : [getNode(key.trim())]);}
}
let nodes:Map<string,Node>, doc:EventTarget & Record<string,any>, motion:EventTarget & {matches:boolean};
let done:ReturnType<typeof vi.fn>, stored:Map<string,string>, silks:Element[], skip:Element, root:Node;
let raf:Map<number,FrameRequestCallback>, serial:number, cleanHero:(()=>void)|undefined;
const getNode=(s:string)=>{if(!nodes.has(s))nodes.set(s,new Node()); return nodes.get(s)!;};
function render(replay=false) {
  hooks.cursor=0;silks=[];
  const tree=Preloader({ribbonText:'Th\u01b0\u01a1ng nhau m\u1ed7i ng\u00e0y',replay,onComplete:done});
  function visit(value:React.ReactNode) {
    if(!React.isValidElement(value)){if(Array.isArray(value))value.forEach(visit);return;}
    const el=value as Element;
    if(el.type===SilkRibbon){silks.push(el);el.props.ref.current ??= {setPath:vi.fn(),setProgress:vi.fn(),setFrame:vi.fn()} satisfies SilkRibbonHandle;}
    else if(el.props.ref) {const target=el.props.className?.startsWith('intro intro-world') ? root : getNode('.'+el.props.className);el.props.ref.current=target;}
    if(el.props.className==='intro-skip')skip=el;
    React.Children.forEach(el.props.children,visit);
  }
  visit(tree);hooks.effects.splice(0).forEach(fn=>fn());return tree;
}
async function start(counter=true,reduced=false,replay=false) {
  if(counter) stored.set('memory',JSON.stringify({artStyle:'anime',startIso:'2020-01-01',vars:{}}));
  motion.matches=reduced;
  render(replay);render(replay);
  await vi.advanceTimersByTimeAsync(600);
  return {timeline: gsap.globalTimeline.getChildren(false,true,true).find(t=>t instanceof gsap.core.Timeline && t.duration()>.1) as gsap.core.Timeline};
}
beforeEach(()=>{
  vi.useFakeTimers();gsap.globalTimeline.clear().pause(); hooks.cursor=0;hooks.slots=[];hooks.effects=[];
  nodes=new Map();root=new Node();stored=new Map();done=vi.fn();raf=new Map();serial=0;
  motion=Object.assign(new EventTarget(),{matches:false});
  doc=Object.assign(new EventTarget(),{hidden:false,activeElement:getNode('previous'),body:{style:{overflow:'auto'}},documentElement:{style:{overflow:'scroll'}},fonts:{ready:Promise.resolve()},querySelector:()=>null});
  vi.stubGlobal('document',doc);vi.stubGlobal('window',{matchMedia:()=>motion});
  vi.stubGlobal('sessionStorage',{getItem:()=>stored.get('seen'),setItem:(_k:string,v:string)=>stored.set('seen',v)});
  vi.stubGlobal('localStorage',{getItem:()=>stored.get('memory')});
  vi.stubGlobal('ResizeObserver',class {observe(){} disconnect(){}});
  vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{raf.set(++serial,fn);return serial;});
  vi.stubGlobal('cancelAnimationFrame',(id:number)=>raf.delete(id));
});
afterEach(()=>{for(const slot of hooks.slots)slot?.cleanup?.();cleanHero?.();cleanHero=undefined;gsap.globalTimeline.clear();vi.useRealTimers();vi.unstubAllGlobals();});

it('mounts the board between two world silk passes, keeps DOM fallback until both paint and restores it on failure',async()=>{
  await start();
  expect(silks).toHaveLength(2);
  const props=silks.map(s=>s.props as SilkRibbonProps);
  for(const p of props){expect(p.ribbonText).toBe('Th\u01b0\u01a1ng nhau m\u1ed7i ng\u00e0y');expect(p.width).toBe(64);expect(p.twist).toBe(Math.PI*2.5);expect(p.artStyle).toBe('anime');expect(p.pauseWhileScrolling).toBe(true);}
  props[0].onReady!();expect(root.dataset.silkReady).toBe('false');
  props[1].onReady!();expect(root.dataset.silkReady).toBe('true');
  props[0].onNotReady!();expect(root.dataset.silkReady).toBe('false');
  props[0].onReady!();expect(root.dataset.silkReady).toBe('true');
  props[1].onFallback!();expect(root.dataset.silkReady).toBe('false');
  props[1].onReady!();expect(root.dataset.silkReady).toBe('false');
  render();expect(silks).toHaveLength(0);
});
it('FLIPs to a late hero, crossfades the sign, and swaps matching path/phase in one completion turn',async()=>{
  const {timeline:tl}=await start();
  const sign=getNode('sign'), ribbon=getNode('heroRibbon'), strings=getNode('strings');
  sign.getBoundingClientRect=()=>({left:40,top:150,width:280,height:180});
  ribbon.getBoundingClientRect=()=>({left:-10,top:80,width:400,height:500});
  const resume=vi.fn(), hold=vi.fn(()=>resume);
  cleanHero=registerHeroHandoff(()=>({sign:sign as unknown as HTMLElement,ribbon:ribbon as unknown as HTMLElement,strings:strings as unknown as SVGSVGElement,hold,frame:{phase:1.2,offset:.3},points:[[0,100,0],[100,120,10],[200,100,20],[300,120,10],[400,100,0]]}));
  tl.seek(6,false);expect(hold).toHaveBeenCalledOnce();expect(sign.style.opacity).toBe('0');expect(ribbon.style.opacity).toBe('0');
  tl.seek(9.15,false);
  const board=getNode('.intro-board-motion');expect(board.x).toBeCloseTo(13.75);expect(board.y).toBeCloseTo(-162.475);
  expect(board.scaleX).toBeCloseTo(280/322.5);expect(board.scaleY).toBeCloseTo(180/187.05);
  tl.seek(9.3,false);expect(Number(sign.style.opacity)).toBeGreaterThan(0);expect(Number(sign.style.opacity)).toBeLessThan(1);
  tl.progress(1,false);
  const handle=silks[1].props.ref.current;
  expect(handle.setPath.mock.calls.at(-1)[0]).toEqual([[-10,180,0],[90,200,10],[190,180,20],[290,200,10],[390,180,0]]);
  expect(handle.setFrame.mock.calls.at(-1)[0]).toEqual({phase:1.2,offset:.3});
  expect(root.style.opacity).toBe('0');expect(ribbon.style.opacity).toBe('');expect(resume).toHaveBeenCalledOnce();expect(done).toHaveBeenCalledOnce();
  expect(doc.body.style.overflow).toBe('auto');expect(stored.get('seen')).toBe('1');
});
it('releases a claimed hero on Skip and ignores subsequent Escape/completion',async()=>{
  const {timeline:tl}=await start();const sign=getNode('sign'),ribbon=getNode('heroRibbon');const resume=vi.fn();
  cleanHero=registerHeroHandoff(()=>({sign:sign as unknown as HTMLElement,ribbon:ribbon as unknown as HTMLElement,points:[[0,0,0],[100,0,0]],hold:()=>resume}));
  tl.seek(6,false);skip.props.onClick();skip.props.onClick();
  doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
  expect(resume).toHaveBeenCalledOnce();expect(done).toHaveBeenCalledOnce();expect(sign.style.opacity).toBe('');expect(ribbon.style.opacity).toBe('');
});
it('runs an 8s guest story without a counter and drifts the silk behind the page',async()=>{
  const {timeline:tl}=await start(false);expect(tl.duration()).toBe(8);tl.progress(1,false);
  const handle=silks[1].props.ref.current;
  expect(handle.setPath.mock.calls.at(-1)[0].every((p:number[])=>p[1]>812&&p[2]<0)).toBe(true);
  expect(done).toHaveBeenCalledOnce();
});
it('uses only the .4s final-frame fade for reduced motion',async()=>{
  const {timeline:tl}=await start(true,true);expect(tl.duration()).toBe(.4);expect(getNode('.intro-title-mask').opacity).toBe(1);
  tl.progress(1,false);expect(done).toHaveBeenCalledOnce();
});
it('pauses on a hidden tab and completes on Escape after resuming',async()=>{
  const {timeline:tl}=await start();doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));expect(tl.paused()).toBe(true);
  await vi.advanceTimersByTimeAsync(11000);expect(done).not.toHaveBeenCalled();
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));expect(tl.paused()).toBe(false);
  doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));expect(done).toHaveBeenCalledOnce();
});
it('does not arm the watchdog when assets finish loading in a hidden tab',async()=>{
  doc.hidden=true;
  const {timeline:tl}=await start();expect(tl.paused()).toBe(true);
  await vi.advanceTimersByTimeAsync(11000);expect(done).not.toHaveBeenCalled();
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
  tl.progress(1,false);expect(done).toHaveBeenCalledOnce();
});
it('skips a seen session but allows replay',async()=>{
  stored.set('seen','1');render();expect(done).toHaveBeenCalledOnce();
  hooks.slots=[];hooks.effects=[];done.mockClear();const {timeline:tl}=await start(false,false,true);expect(tl.duration()).toBe(8);expect(done).not.toHaveBeenCalled();
});
