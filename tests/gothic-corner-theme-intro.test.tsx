import { expect, it } from 'vitest';
import { loadScene } from '@/components/intro/scenes';

it('registers the gothic intro scene with the spec beats', async () => {
  const scene = await loadScene('gothic');
  const starts = scene!.tracks.map((t) => t.at);
  for (const ms of [0, 800, 1600, 2600, 3600]) expect(starts).toContain(ms);
});
