import { NextRequest, NextResponse } from 'next/server';
import { loadStore } from '@/lib/store';
import { getSessionViewer, unauthorized } from '@/lib/session';
import { ThemeConfig } from '@/types/domain';
import { validateThemePatch } from '@/lib/theme';
import { activityFor } from '@/lib/activity';
import { commitBoard } from '@/lib/mutation';
import { themeExpectationsMatch } from '@/lib/theme-edit';

export async function GET(req: NextRequest) {
  if (!getSessionViewer(req)) return unauthorized();
  const store = await loadStore();
  return NextResponse.json({ theme: store.theme });
}

export async function PATCH(req: NextRequest) {
  const viewer = getSessionViewer(req);
  if (!viewer) return unauthorized();
  const { expected, ...body } = (await req.json()) as Partial<ThemeConfig> & { expected?: Partial<ThemeConfig> };
  const store = await loadStore();

  const validated = validateThemePatch(body, store.theme);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });
  if (expected !== undefined && (!expected || typeof expected !== 'object' || !themeExpectationsMatch(store.theme, body, expected))) {
    return NextResponse.json({ error: 'Người kia vừa đổi một mục bạn đang sửa. Hoàn tác để xem bản mới rồi thử lại nhé.' }, { status: 409 });
  }
  store.theme = validated.theme;
  const error = await commitBoard(store, activityFor(req, viewer, 'theme.updated'));
  if (error) return error;

  return NextResponse.json({ theme: store.theme });
}
