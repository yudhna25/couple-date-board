import { expect, it } from 'vitest';
import { INTRO_LABELS } from '@/components/preloader/timeline';
it('exports the approved beat schedule', () => {
  expect(INTRO_LABELS).toEqual({ counter: .2, title: 1.8, ribbon: 2.6, mascot: 3.8, open: 4.8 });
  expect(INTRO_LABELS.open - 1.6).toBeCloseTo(3.2);
});
