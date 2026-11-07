import { NextRequest, NextResponse } from 'next/server';
import { getMemoryStore } from '@/lib/supabase';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { ThemeConfig } from '@/types/domain';

export async function GET() {
  const store = getMemoryStore();
  return NextResponse.json({ theme: store.theme });
}

export async function PATCH(req: NextRequest) {
  if (!getSessionViewer(req)) return unauthorized();
  const body = (await req.json()) as Partial<ThemeConfig>;
  const store = getMemoryStore();

  store.theme = {
    ...store.theme,
    ...body,
    lowScoreThreshold:
      typeof body.lowScoreThreshold === 'number'
        ? Math.max(1.0, Math.min(9.5, body.lowScoreThreshold))
        : store.theme.lowScoreThreshold,
  };

  return NextResponse.json({ theme: store.theme });
}
