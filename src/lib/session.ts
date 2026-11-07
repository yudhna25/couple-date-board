import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth';
import { PartnerId } from '@/types/domain';

/**
 * The only trusted source of "who is asking" is the signed session cookie set after a correct PIN.
 * Headers and request bodies are never trusted: they would let anyone read the other partner's secret dates.
 */
export function getSessionViewer(req: NextRequest): PartnerId | null {
  return verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
}

export function unauthorized(): NextResponse {
  return NextResponse.json(
    { error: 'Phiên đã hết hạn. Nhập lại mã PIN để tiếp tục nhé.' },
    { status: 401 }
  );
}
