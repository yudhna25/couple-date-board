import { NextRequest, NextResponse } from 'next/server';
import { loadStore, saveStore } from '@/lib/store';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { ThemeConfig } from '@/types/domain';

export async function GET() {
  const store = await loadStore();
  return NextResponse.json({ theme: store.theme });
}

export async function PATCH(req: NextRequest) {
  if (!getSessionViewer(req)) return unauthorized();
  const body = (await req.json()) as Partial<ThemeConfig>;
  const store = await loadStore();

  store.theme = {
    ...store.theme,
    ...body,
    lowScoreThreshold:
      typeof body.lowScoreThreshold === 'number'
        ? Math.max(1.0, Math.min(9.5, body.lowScoreThreshold))
        : store.theme.lowScoreThreshold,
  };
  await saveStore(store);

  return NextResponse.json({ theme: store.theme });
}
