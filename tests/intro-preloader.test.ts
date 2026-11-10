import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as React from 'react';
import gsap, { CSSPlugin } from 'gsap';
import { registerHeroHandoff } from '@/lib/hero-handoff';
import { SilkRibbon, type SilkRibbonHandle, type SilkRibbonProps } from '@/components/silk/SilkRibbon';
import { INTRO_LABELS as BEATS, INTRO_RETARGET, INTRO_LANDING, introDuration } from '@/components/preloader/timeline';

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
import { WORLD_UI } from '@/worlds/ui';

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
let resize:()=>void;
const tickResize=()=>{resize();const pending=[...raf.values()];raf.clear();pending.forEach(fn=>fn(0));};
const getNode=(s:string)=>{if(!nodes.has(s))nodes.set(s,new Node()); return nodes.get(s)!;};
const translation=(node:Node,key:'x'|'y')=>parseFloat(String(node[key]));
function render(replay=false) {
  hooks.cursor=0;silks=[];
  const tree=Preloader({ribbonText:'Th\u01b0\u01a1ng nhau m\u1ed7i ng\u00e0y',replay,onComplete:done});
  function visit(value:React.ReactNode) {
    if(!React.isValidElement(value)){if(Array.isArray(value))value.forEach(visit);return;}
    const el=value as Element;
    if(el.type===SilkRibbon){silks.push(el);el.props.ref.current ??= {setPath:vi.fn(),setProgress:vi.fn(),setFrame:vi.fn(),setPathAndFrame:vi.fn()} satisfies SilkRibbonHandle;}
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
  vi.stubGlobal('ResizeObserver',class {constructor(fn:()=>void){resize=fn;} observe(){} disconnect(){}});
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
it('mounts the active atmosphere inside the fading backdrop and protects all central text',async()=>{
  await start();
  const tree=render() as Element;
  const backdrop=React.Children.toArray(tree.props.children).find(child=>React.isValidElement(child)&&(child as Element).props.className==='intro-backdrop') as Element;
  const scene=React.Children.only(backdrop.props.children) as Element;
  expect(scene.type).toBe(WORLD_UI.anime.atmosphere);
  const top=parseFloat(root.style['--intro-atmosphere-top']);
  const bottom=parseFloat(root.style['--intro-atmosphere-bottom']);
  expect(top).toBeLessThanOrEqual(812/2-132);
  expect(bottom).toBeGreaterThanOrEqual(812/2+187.05/2);
});
it('FLIPs to a late hero, crossfades the sign, and swaps matching path/phase in one completion turn',async()=>{
  const {timeline:tl}=await start();
  const sign=getNode('sign'), ribbon=getNode('heroRibbon'), strings=getNode('strings');
  sign.getBoundingClientRect=()=>({left:40,top:150,width:280,height:180});
  ribbon.getBoundingClientRect=()=>({left:-10,top:80,width:400,height:500});
  const resume=vi.fn(), hold=vi.fn(()=>resume);
  cleanHero=registerHeroHandoff(()=>({sign:sign as unknown as HTMLElement,ribbon:ribbon as unknown as HTMLElement,strings:strings as unknown as SVGSVGElement,hold,frame:{phase:1.2,offset:.3},points:[[0,100,0],[100,120,10],[200,100,20],[300,120,10],[400,100,0]]}));
  tl.seek(BEATS.unwrap,false);expect(hold).toHaveBeenCalledOnce();expect(sign.style.opacity).toBe('0');expect(ribbon.style.opacity).toBe('0');
  tl.seek(INTRO_LANDING,false);
  const board=getNode('.intro-board-motion');expect(translation(board,'x')).toBeCloseTo(13.75);expect(translation(board,'y')).toBeCloseTo(-162.475);
  expect(board.scaleX).toBeCloseTo(280/322.5);expect(board.scaleY).toBeCloseTo(180/187.05);
  tl.seek(BEATS.handoff-.2,false);expect(Number(sign.style.opacity)).toBeGreaterThan(0);expect(Number(sign.style.opacity)).toBeLessThan(1);
  tl.progress(1,false);
  const handle=silks[1].props.ref.current;
  expect(handle.setPathAndFrame.mock.calls.at(-1)[0]).toEqual([[-10,180,0],[90,200,10],[190,180,20],[290,200,10],[390,180,0]]);
  expect(handle.setPathAndFrame.mock.calls.at(-1).slice(1)).toEqual([{phase:1.2,offset:.3},true]);
  expect(root.style.opacity).toBe('0');expect(ribbon.style.opacity).toBe('');expect(resume).toHaveBeenCalledOnce();expect(done).toHaveBeenCalledOnce();
  expect(doc.body.style.overflow).toBe('auto');expect(stored.get('seen')).toBe('1');
});
it.each([true,false])('lands the rendered CSS board on the signed-in hero within one pixel, counter=%s',async(counter)=>{
  // Exercise the real CSSPlugin: plain objects accept unitless x/y and cannot
  // catch invalid CSS such as translate(3.75, -176.475).
  const board=Object.assign(getNode('.intro-board-motion'),{nodeType:1,offsetParent:root});
  Object.assign(board.style,{transform:'none',transformOrigin:'0px 0px',perspective:''});
  doc.createElement=()=>({style:{transform:'',transformOrigin:'',perspective:''}});
  Object.assign(window,{document:doc});
  vi.stubGlobal('getComputedStyle',()=>({transform:'none',transformOrigin:'0px 0px',translate:'none',rotate:'none',scale:'none',getPropertyValue:()=>''}));
  gsap.registerPlugin(CSSPlugin);
  const sign=getNode('sign'),ribbon=getNode('heroRibbon');
  sign.getBoundingClientRect=()=>({left:30,top:136,width:315,height:180});
  ribbon.getBoundingClientRect=()=>({left:0,top:80,width:375,height:500});
  cleanHero=registerHeroHandoff(()=>({sign:sign as unknown as HTMLElement,ribbon:ribbon as unknown as HTMLElement,points:[[0,100,0],[375,100,0]]}));
  const {timeline:tl}=await start(counter);
  const shift=counter?0:BEATS.title;
  for(let time=.1;time<INTRO_LANDING-shift;time+=.1)tl.seek(time,false);
  tl.seek(INTRO_LANDING-shift,false);
  const transform=board.style.transform as string;
  const translate=/translate(?:3d)?\((-?[\d.]+)px,\s*(-?[\d.]+)px(?:,\s*0px)?\)/.exec(transform);
  expect(translate,transform).not.toBeNull();
  const scale=/scale\(([\d.]+),\s*([\d.]+)\)/.exec(transform);
  expect(scale,transform).not.toBeNull();
  const actual=[parseFloat(board.style.left)+Number(translate![1]),parseFloat(board.style.top)+Number(translate![2]),parseFloat(board.style.width)*Number(scale![1]),parseFloat(board.style.height)*Number(scale![2])];
  [30,136,315,180].forEach((value,i)=>expect(Math.abs(actual[i]-value)).toBeLessThanOrEqual(1));
  expect(getNode('.intro-title-mask').opacity).toBe(0);
  expect(getNode('.intro-frame').opacity).toBe(1);
  expect(Number(board.style.opacity)).toBe(1);
  expect(getNode('.intro-strings').scaleY).toBe(1);
  expect(getNode('.intro-strings').style.transformOrigin).toBe('0px 136px');
  expect(getNode('.string0').style).toMatchObject({left:'66px',top:'80px',height:'74px'});
  expect(getNode('.string1').style).toMatchObject({left:'309px',top:'80px',height:'74px'});
  expect(Number(sign.style.opacity)).toBe(0);
  tl.seek(BEATS.handoff-shift-.15,false);
  expect(Number(sign.style.opacity)).toBeGreaterThan(0);
  expect(Number(board.style.opacity)).toBeGreaterThan(0);
  expect(Number(board.style.opacity)).toBeLessThan(1);
  tl.progress(1,false);
  expect(board.style.transform).toBe(transform);
  expect(done).toHaveBeenCalledOnce();
});
it('releases a claimed hero on Skip and ignores subsequent Escape/completion',async()=>{
  const {timeline:tl}=await start();const sign=getNode('sign'),ribbon=getNode('heroRibbon');const resume=vi.fn();
  cleanHero=registerHeroHandoff(()=>({sign:sign as unknown as HTMLElement,ribbon:ribbon as unknown as HTMLElement,points:[[0,0,0],[100,0,0]],hold:()=>resume}));
  tl.seek(BEATS.unwrap,false);skip.props.onClick();skip.props.onClick();
  doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
  expect(resume).toHaveBeenCalledOnce();expect(done).toHaveBeenCalledOnce();expect(sign.style.opacity).toBe('');expect(ribbon.style.opacity).toBe('');
});
it('runs an 8s guest story without a counter and drifts the silk behind the page',async()=>{
  const {timeline:tl}=await start(false);expect(tl.duration()).toBe(BEATS.handoff-BEATS.title);tl.progress(1,false);
  const handle=silks[1].props.ref.current;
  expect(handle.setPathAndFrame.mock.calls.at(-1)[0].every((p:number[])=>p[1]>812&&p[2]<0)).toBe(true);
  expect(getNode('.intro-silk-front').style.zIndex).toBe('1');
  expect(done).toHaveBeenCalledOnce();
});
it('uses one batched ribbon write per story tick and reserves synchronous paint for completion',async()=>{
  const {timeline:tl}=await start();
  const handles=silks.map(s=>s.props.ref.current);
  handles.forEach(h=>{h.setPathAndFrame.mockClear();h.setPath.mockClear();h.setFrame.mockClear();});
  tl.seek(BEATS.tug,false);
  for(const h of handles){expect(h.setPathAndFrame).toHaveBeenCalledOnce();expect(h.setPathAndFrame.mock.calls[0][2]).toBe(false);expect(h.setPath).not.toHaveBeenCalled();expect(h.setFrame).not.toHaveBeenCalled();}
});
it.each([true,false])('allows story duration plus three seconds after assets, counter=%s',async(counter)=>{
  await start(counter);
  const duration=BEATS.handoff-(counter?0:BEATS.title);
  await vi.advanceTimersByTimeAsync((duration+3)*1000-1);expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);expect(done).toHaveBeenCalledOnce();
});
it.each([true,false])('takes a hero registered after unwrap and resamples its two-point path, counter=%s',async(counter)=>{
  const {timeline:tl}=await start(counter);const shift=counter?0:BEATS.title;tl.seek(BEATS.unwrap-shift,false);
  const sign=getNode('sign'),ribbon=getNode('heroRibbon'),hold=vi.fn(()=>vi.fn());
  sign.getBoundingClientRect=()=>({left:40,top:150,width:280,height:180});
  ribbon.getBoundingClientRect=()=>({left:0,top:0,width:375,height:500});
  cleanHero=registerHeroHandoff(()=>({sign:sign as unknown as HTMLElement,ribbon:ribbon as unknown as HTMLElement,points:[[0,100,0],[400,200,20]],hold}));
  tl.seek(INTRO_RETARGET-shift,false);expect(hold).toHaveBeenCalledOnce();
  tl.progress(1,false);
  expect(silks[1].props.ref.current.setPathAndFrame.mock.calls.at(-1)[0]).toEqual([[0,100,0],[100,125,5],[200,150,10],[300,175,15],[400,200,20]]);
  expect(translation(getNode('.intro-board-motion'),'x')).toBeCloseTo(13.75);
});
it('re-reads moving hero geometry shortly before landing without a board or path jump',async()=>{
  const {timeline:tl}=await start();const sign=getNode('sign'),ribbon=getNode('heroRibbon');
  let left=40,top=150;
  sign.getBoundingClientRect=()=>({left,top,width:280,height:180});
  ribbon.getBoundingClientRect=()=>({left,top:80,width:375,height:500});
  cleanHero=registerHeroHandoff(()=>({sign:sign as unknown as HTMLElement,ribbon:ribbon as unknown as HTMLElement,points:[[0,100,0],[100,120,0],[200,100,0],[300,120,0],[400,100,0]]}));
  tl.seek(BEATS.unwrap,false);tl.seek(INTRO_RETARGET-.00001,false);
  const board=getNode('.intro-board-motion'),x=translation(board,'x');
  const path=silks[1].props.ref.current.setPathAndFrame.mock.calls.at(-1)[0].map((p:number[])=>[...p]);
  left=65;top=190;tl.seek(INTRO_RETARGET,false);
  expect(translation(board,'x')).toBeCloseTo(x,2);
  expect(silks[1].props.ref.current.setPathAndFrame.mock.calls.at(-1)[0][0][0]).toBeCloseTo(path[0][0],2);
  tl.progress(1,false);expect(translation(board,'x')).toBeCloseTo(38.75);expect(translation(board,'y')).toBeCloseTo(-122.475);
  expect(silks[1].props.ref.current.setPathAndFrame.mock.calls.at(-1)[0][0]).toEqual([65,180,0]);
  expect(getNode('.intro-strings').style.transformOrigin).toBe('0px 190px');
});
it('ignores phone chrome height changes and last-second resizes, and relayouts large changes',async()=>{
  const {timeline:tl}=await start();tl.seek(BEATS.unwrap+.2,false);
  const initial=getNode('.intro-board-motion').style.top;
  root.clientHeight-=80;tickResize();expect(done).not.toHaveBeenCalled();expect(getNode('.intro-board-motion').style.top).toBe(initial);
  root.clientWidth=812;root.clientHeight=375;tickResize();expect(done).not.toHaveBeenCalled();expect(getNode('.intro-board-motion').style.width).toBe('520px');
  tl.seek(BEATS.handoff-.5,false);const width=getNode('.intro-board-motion').style.width;
  root.clientWidth=600;tickResize();expect(done).not.toHaveBeenCalled();expect(getNode('.intro-board-motion').style.width).toBe(width);
});
it('uses the centred fade when the selected sign is outside the viewport',async()=>{
  const {timeline:tl}=await start();const sign=getNode('sign'),ribbon=getNode('heroRibbon');
  sign.getBoundingClientRect=()=>({left:40,top:-400,width:280,height:180});
  cleanHero=registerHeroHandoff(()=>({sign:sign as unknown as HTMLElement,ribbon:ribbon as unknown as HTMLElement,points:[[0,0,0],[100,0,0]]}));
  tl.progress(1,false);const board=getNode('.intro-board-motion');expect(translation(board,'x')).toBe(0);expect(translation(board,'y')).toBe(0);expect(board.scaleX).toBe(1);
});
it('returns to the back guest pass if a claimed sign scrolls offscreen before landing',async()=>{
  const {timeline:tl}=await start();const sign=getNode('sign'),ribbon=getNode('heroRibbon'),resume=vi.fn();let top=150;
  sign.getBoundingClientRect=()=>({left:40,top,width:280,height:180});
  cleanHero=registerHeroHandoff(()=>({sign:sign as unknown as HTMLElement,ribbon:ribbon as unknown as HTMLElement,points:[[0,100,0],[100,100,0]],hold:()=>resume}));
  tl.seek(BEATS.unwrap,false);top=-400;tl.seek(INTRO_RETARGET,false);
  expect(resume).toHaveBeenCalledOnce();expect(getNode('.intro-silk-front').style.zIndex).toBe('1');
  tl.progress(1,false);expect(translation(getNode('.intro-board-motion'),'x')).toBe(0);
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
  hooks.slots=[];hooks.effects=[];done.mockClear();const {timeline:tl}=await start(false,false,true);expect(tl.duration()).toBe(introDuration(null));expect(done).not.toHaveBeenCalled();
});
