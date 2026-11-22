import { expect, it, vi } from 'vitest';
import { acquireHeroHandoff, getHeroHandoff, registerHeroHandoff } from '@/lib/hero-handoff';

it('holds the hero and restores opacity and physics exactly once on skip or normal completion', () => {
  const sign = { style: { opacity: '.8' }, getBoundingClientRect: () => ({left:30,top:80,width:250,height:140}) } as unknown as HTMLElement;
  const ribbon = { style: { opacity: '' }, getBoundingClientRect: () => ({left:-10,top:40,width:400,height:300}) } as unknown as HTMLElement;
  const resume = vi.fn(); const hold = vi.fn(() => resume);
  const unregister = registerHeroHandoff(() => ({sign,ribbon,points:[[0,10,2],[100,20,3]],hold}));
  const lease = acquireHeroHandoff()!;
  expect(hold).toHaveBeenCalledOnce(); expect(sign.style.opacity).toBe('0'); expect(ribbon.style.opacity).toBe('0');
  expect(lease.ribbonPath).toEqual([[-10,50,2],[90,60,3]]);
  lease.revealSign(.5); expect(sign.style.opacity).toBe('0.4');
  lease.release(); lease.release();
  expect(resume).toHaveBeenCalledOnce(); expect(sign.style.opacity).toBe('.8'); expect(ribbon.style.opacity).toBe('');
  unregister(); expect(getHeroHandoff().signRect).toBeNull();
});
it('leaves an unready or signless hero visible for the guest path', () => {
  expect(acquireHeroHandoff()).toBeNull();
  const ribbon = {style:{opacity:''},getBoundingClientRect:()=>({left:0,top:0,width:300,height:300})} as unknown as HTMLElement;
  const stop=registerHeroHandoff(()=>({sign:null,ribbon,points:[[0,0,0],[100,100,0]]}));
  expect(acquireHeroHandoff()).toBeNull(); expect(ribbon.style.opacity).toBe(''); stop();
});

it('drives the hero ribbon reveal and lands the real sign during a lease, and resets on release', () => {
  const sign = { style: { opacity: '' }, getBoundingClientRect: () => ({left:0,top:0,width:200,height:100}) } as unknown as HTMLElement;
  const ribbon = { style: { opacity: '' }, getBoundingClientRect: () => ({left:0,top:0,width:400,height:300}) } as unknown as HTMLElement;
  const reveal = vi.fn(), land = vi.fn(), resume = vi.fn();
  const unregister = registerHeroHandoff(() => ({sign,ribbon,points:[[0,0,0],[100,0,0]],hold:()=>resume,reveal,land}));
  const lease = acquireHeroHandoff()!;
  const tip = vi.fn();
  lease.setRibbonReveal(0.3, tip);
  expect(reveal).toHaveBeenLastCalledWith(0.3, tip);
  expect(ribbon.style.opacity).toBe('');
  lease.land({ vx: 0, vy: 760, vr: 0.9 });
  expect(sign.style.opacity).toBe('');
  expect(land).toHaveBeenCalledWith({ vx: 0, vy: 760, vr: 0.9 });
  expect(resume).toHaveBeenCalledOnce();
  lease.release();
  expect(reveal).toHaveBeenLastCalledWith(1);
  expect(resume).toHaveBeenCalledOnce();
  lease.setRibbonReveal(0.2, tip); lease.land({ vx: 0, vy: 1, vr: 0 });
  expect(reveal).toHaveBeenLastCalledWith(1); expect(land).toHaveBeenCalledOnce();
  unregister();
});

it('passes rest option to hold only when keepSign is true', () => {
  const sign = { style: { opacity: '' }, getBoundingClientRect: () => ({left:0,top:0,width:200,height:100}) } as unknown as HTMLElement;
  const ribbon = { style: { opacity: '' }, getBoundingClientRect: () => ({left:0,top:0,width:400,height:300}) } as unknown as HTMLElement;
  const hold = vi.fn(() => vi.fn());
  const unregister = registerHeroHandoff(() => ({ sign, ribbon, points: [[0,0,0],[100,0,0]], hold }));

  const normal = acquireHeroHandoff()!;
  expect(hold).toHaveBeenLastCalledWith();
  normal.release();

  const kept = acquireHeroHandoff({ keepSign: true })!;
  expect(hold).toHaveBeenLastCalledWith({ rest: true });
  kept.release();

  unregister();
});
