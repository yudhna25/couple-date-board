import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { petalBurst, vineBetween } from '@/components/gothic/motion';
import { BookViewer } from '@/components/tab3-memories/scrap/BookViewer';
import { ScrapPageView } from '@/components/tab3-memories/scrap/ScrapPageView';
import { burstHearts, flyHearts } from '@/lib/hearts';
import type { ArtStyle, ScrapPage } from '@/types/domain';

vi.mock('@/components/Portal', () => ({ Portal: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/components/gothic/motion', async (original) => ({
  ...await original<typeof import('@/components/gothic/motion')>(),
  petalBurst: vi.fn(async () => {}),
  vineBetween: vi.fn(async () => {}),
}));

vi.mock('gsap', () => {
  const timeline = { to: () => timeline };
  return {
    default: {
      timeline: () => timeline,
      set: () => {},
      utils: { random: () => 16 },
      to: (_el: unknown, config: { onComplete?: () => void }) => config.onComplete?.(),
    },
  };
});

const page: ScrapPage = {
  paper: 'blush',
  items: [
    { id: 'ink', kind: 'text', text: 'A handwritten note', color: '#2B5D8A', x: 50, y: 20, w: 80, rot: 2, z: 1 },
    { id: 'drawn', kind: 'doodle', src: 'heart', color: '#665940', x: 32, y: 40, w: 20, rot: 0, z: 2 },
    { id: 'photo', kind: 'photo', src: '/memories/photo.webp', x: 60, y: 65, w: 40, rot: -6, z: 3 },
    { id: 'sticker', kind: 'sticker', src: 'cheers', x: 40, y: 80, w: 20, rot: 0, z: 4 },
  ],
};
const bookProps = {
  pages: [{ id: 'd1', title: 'Bản nhạc dưới trăng', page }],
  coupleNames: ['Minthư', 'Jue'] as [string, string],
  onClose: vi.fn(),
};

function render(style: ArtStyle, children: React.ReactNode) {
  return renderToStaticMarkup(<ArtWorldProvider artStyle={style}>{children}</ArtWorldProvider>);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('draws the black rose-framed book cover with the couple names', () => {
  const html = render('gothic', <BookViewer {...bookProps} />);
  expect(html).toContain('gothic-cover');
  expect(html).toContain('Minthư');
  expect(html).toContain('Jue');
  expect(html).toContain('class="rose');
});

it('renders the same saved paper, ink, drawing and photo in the gothic book', () => {
  // Stickers are mascot art and follow the active world, as in every other world and in the
  // sticker picker; everything the user made (paper, ink, drawing, photo) stays byte-identical.
  const userMade = { ...page, items: page.items.filter((item) => item.kind !== 'sticker') };
  const saved = render('illustration', <ScrapPageView page={userMade} pageNumber={1} />);
  expect(saved).toContain('paper-blush');
  expect(saved).toContain('#2B5D8A');
  const book = render('gothic', <BookViewer {...bookProps} pages={[{ ...bookProps.pages[0], page: userMade }]} />);
  expect(book).toContain(saved.slice(saved.indexOf('<div class="scrap-page')));
});

it('draws stickers with the gothic mascots, matching the gothic sticker picker', () => {
  const html = render('gothic', <ScrapPageView page={page} pageNumber={1} />);
  expect(html).toContain('/chars/worlds/gothic/cheers.webp');
  expect(html).not.toContain('/chars/cheers.webp');
});

function setArtStyle(artStyle: ArtStyle) {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
  const node = () => ({ style: {}, setAttribute() {}, appendChild() {}, remove() {} });
  vi.stubGlobal('document', {
    documentElement: { dataset: { artStyle } },
    body: node(),
    getElementById: () => null,
    createElement: node,
    createElementNS: node,
  });
}

it('bursts into petals and one accent heart only in gothic', async () => {
  setArtStyle('gothic');
  await burstHearts(10, 10);
  expect(petalBurst).toHaveBeenCalledWith(10, 10, { n: 12, heart: true });

  setArtStyle('anime');
  await burstHearts(10, 10);
  expect(petalBurst).toHaveBeenCalledTimes(1);
});

it('sends a thorn vine between the two hug endpoints only in gothic', async () => {
  const endpoint = (left: number) => ({
    getBoundingClientRect: () => ({ left, top: 10, width: 25, height: 25 }),
  } as Element);
  const from = endpoint(10);
  const to = endpoint(40);
  setArtStyle('gothic');
  await flyHearts(from, to);
  expect(vineBetween).toHaveBeenCalledWith(from, to);

  setArtStyle('anime');
  await flyHearts(from, to);
  expect(vineBetween).toHaveBeenCalledTimes(1);
});
