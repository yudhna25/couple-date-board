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
