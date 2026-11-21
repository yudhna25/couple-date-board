import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { CreatedDatesQueue } from '@/components/tab2-history/CreatedDatesQueue';
import { chapterLore } from '@/lib/gothic-lore';
import type { ArtStyle, DatePlan, PartnerId } from '@/types/domain';

const nowMs = Date.parse('2026-11-21T10:00:00+07:00');
const first: DatePlan = {
  id: 'first', creatorId: 'partner_a', title: 'Mưa trên phố', visibility: 'public',
  revealAt: null, vibe: null, status: 'scheduled', createdAt: '2026-11-20T11:00:00+07:00', stages: [],
};
const secret: DatePlan = {
  ...first, id: 'secret', creatorId: 'partner_b', title: 'Bản nhạc dưới trăng', visibility: 'secret',
  revealAt: '2026-11-21T11:00:00+07:00', createdAt: '2026-11-21T09:00:00+07:00',
};
const archived: DatePlan = { ...first, id: 'archived', title: 'Trang đã cất', status: 'archived' };
const partners = {
  partner_a: { id: 'partner_a' as const, displayName: 'Minthư', email: '', avatarUrl: '', catchphrase: '' },
  partner_b: { id: 'partner_b' as const, displayName: 'Jue', email: '', avatarUrl: '', catchphrase: '' },
};

function render(style: ArtStyle, dates: DatePlan[], viewerId: PartnerId = 'partner_a', now = nowMs) {
  return renderToStaticMarkup(
    <ArtWorldProvider artStyle={style}>
      <CreatedDatesQueue dates={dates} viewerId={viewerId} partners={partners} nowMs={now}
        onEditDate={vi.fn()} onDeleteDate={vi.fn()} />
    </ArtWorldProvider>,
  );
}

it('lists exactly the dates the default world lists, in the same order', () => {
  const dates = [first, archived, secret];
  const titles = (html: string) => [...html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((entry) => entry[1]);
  expect(titles(render('gothic', dates))).toEqual(titles(render('illustration', dates)));
  expect(titles(render('gothic', dates))).toEqual(['Lịch hẹn bí mật', first.title]);
});

it('coils a black rose around a secret and hides the name only from the partner before reveal', () => {
  const locked = render('gothic', [secret]);
  expect(locked).not.toContain(secret.title);
  expect(locked).toContain('data-state="black"');
  expect(locked).toContain('Gai giữ lời hứa thay bạn.');
  expect(render('gothic', [secret], 'partner_b')).toContain(secret.title);
  expect(render('gothic', [secret], 'partner_a', Date.parse(secret.revealAt!))).toContain(secret.title);
});

it('writes Roman chapter numbers and lore beside an ordinary date with no stages', () => {
  const html = render('gothic', [first]);
  expect(html).toContain('Chương I');
  expect(html).toContain(chapterLore(first));
});
