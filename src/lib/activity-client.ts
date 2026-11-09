import type { ActivityPage, ActivityView } from '@/lib/activity-types';
import type { PartnerId } from '@/types/domain';

export const ACTIVITY_POLL_MS = 4000;
export const ACTIVITY_SIGNAL = 'cdb:activity';

export interface ActivityState extends ActivityPage {
  initialized: boolean;
}

export interface ActivitySnapshot extends ActivityState {
  loading: boolean;
  loadingMore: boolean;
  markingRead: boolean;
  error: string | null;
  historyError: string | null;
  readError: string | null;
}

export function compareActivityIds(a: string, b: string): number {
  const left = BigInt(a);
  const right = BigInt(b);
  return left < right ? -1 : left > right ? 1 : 0;
}

const maximum = (a: string, b: string) => compareActivityIds(a, b) >= 0 ? a : b;
const eventKey = (id: string) => BigInt(id).toString();

export function createActivityState(): ActivityState {
  return { events: [], latestCursor: '0', readCursor: '0', unreadCount: 0, nextBefore: null, initialized: false };
}

/** Only saved board changes need a board reload; these three actions are metadata-only. */
function changesBoard(event: ActivityView): boolean {
  return !['card.drawn', 'hug.sent', 'poke.sent'].includes(event.action);
}

export function mergeActivityPage(
  current: ActivityState,
  page: ActivityPage,
  mode: 'baseline' | 'incremental' | 'history' | 'resume',
  viewerId?: PartnerId,
): { state: ActivityState; newEvents: ActivityView[]; refreshBoard: boolean } {
  const byId = new Map(current.events.map((event) => [eventKey(event.id), event]));
  const added = new Map<string, ActivityView>();
  for (const event of page.events) {
    const key = eventKey(event.id);
    if (!byId.has(key) && compareActivityIds(event.id, current.latestCursor) > 0) added.set(key, event);
    byId.set(key, event);
  }
  const events = [...byId.values()].sort((a, b) => compareActivityIds(b.id, a.id));
  if (mode === 'history') {
    return { state: { ...current, events, nextBefore: page.nextBefore }, newEvents: [], refreshBoard: false };
  }

  // An ASC page's latestCursor is a server watermark, not proof that all rows arrived.
  // Advance through its actual rows so a 50-row response cannot skip the next batch.
  const receivedCursor = mode === 'incremental' && page.events.length > 0
    ? page.events.reduce((cursor, event) => maximum(cursor, event.id), current.latestCursor)
    : page.latestCursor;
  const readCursor = maximum(current.readCursor, page.readCursor);
  const readResponseIsStale = compareActivityIds(page.readCursor, current.readCursor) < 0;
  const unreadCount = readResponseIsStale
    ? current.unreadCount + [...added.values()].filter((event) => event.actorId !== viewerId && compareActivityIds(event.id, readCursor) > 0).length
    : page.unreadCount;
  const fresh = [...added.values()].sort((a, b) => compareActivityIds(a.id, b.id));
  return {
    state: {
      events,
      latestCursor: maximum(current.latestCursor, receivedCursor),
      readCursor,
      unreadCount,
      nextBefore: mode === 'incremental' ? current.nextBefore : page.nextBefore,
      initialized: true,
    },
    newEvents: current.initialized && mode === 'incremental' ? fresh : [],
    refreshBoard: current.initialized && ((mode === 'resume' && compareActivityIds(page.latestCursor, current.latestCursor) > 0)
      || fresh.some((event) => event.actorId !== viewerId && changesBoard(event))),
  };
}

const timestampFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

export function formatActivityTimestamp(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'Không rõ thời điểm' : `${timestampFormatter.format(date)} · GMT+7`;
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
interface ActivityClientOptions {
  viewerId: PartnerId;
  fetcher?: Fetcher;
  onChange?: (snapshot: ActivitySnapshot) => void;
  onToast?: (events: ActivityView[]) => void;
  onBoardChange?: () => void;
}

function validCursor(value: unknown): value is string {
  return typeof value === 'string' && /^\d+$/.test(value);
}

function activityPage(value: unknown): ActivityPage {
  const page = value as ActivityPage | null;
  if (!page || !Array.isArray(page.events) || !validCursor(page.latestCursor) || !validCursor(page.readCursor)
    || !Number.isSafeInteger(page.unreadCount) || page.unreadCount < 0
    || (page.nextBefore !== null && !validCursor(page.nextBefore))
    || page.events.some((event) => !event || !validCursor(event.id)
      || !['partner_a', 'partner_b'].includes(event.actorId) || typeof event.message !== 'string'
      || typeof event.createdAt !== 'string' || !['tab1', 'tab2', 'tab3', 'tab4', 'tab5'].includes(event.destination))) {
    throw new Error('Chưa đọc được thông báo. Thử lại nhé.');
  }
  return page;
}

async function request(fetcher: Fetcher, url: string, signal: AbortSignal, init?: RequestInit): Promise<unknown> {
  const response = await fetcher(url, { ...init, signal, credentials: 'same-origin', cache: 'no-store' });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body && typeof body.error === 'string' ? body.error : 'Chưa tải được thông báo. Thử lại nhé.');
  return body;
}

const errorText = (error: unknown) => error instanceof Error && !(error instanceof TypeError)
  ? error.message : 'Mất kết nối. Thông báo sẽ cập nhật khi có mạng; bạn cũng có thể thử lại.';

/** One instance per viewer. All async paths are cancelled/ignored on stop. No board/media polling. */
export class ActivityClient {
  private snapshot: ActivitySnapshot = {
    ...createActivityState(), loading: true, loadingMore: false, markingRead: false,
    error: null, historyError: null, readError: null,
  };
  private readonly fetcher: Fetcher;
  private running = false;
  private active = true;
  private polling = false;
  private queued = false;
  private resumeNeeded = false;
  private lastSuccess = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private boardTimer: ReturnType<typeof setTimeout> | null = null;
  private boardRefreshNeeded = false;
  private pollAbort: AbortController | null = null;
  private historyAbort: AbortController | null = null;
  private readAbort: AbortController | null = null;

  constructor(private readonly options: ActivityClientOptions) {
    this.fetcher = options.fetcher ?? ((url, init) => fetch(url, init));
  }

  getSnapshot = (): ActivitySnapshot => this.snapshot;

  start(active = true): void {
    this.running = true;
    this.active = active;
    if (active) this.refresh();
  }

  stop(): void {
    this.running = false;
    this.clearTimer();
    if (this.boardTimer) clearTimeout(this.boardTimer);
    this.boardTimer = null;
    this.pollAbort?.abort();
    this.historyAbort?.abort();
    this.readAbort?.abort();
  }

  setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    this.resumeNeeded = true;
    this.clearTimer();
    if (!active) {
      this.pollAbort?.abort();
      if (this.boardTimer) clearTimeout(this.boardTimer);
      this.boardTimer = null;
    } else {
      this.refresh(true);
    }
  }

  refresh(resume = false): void {
    this.resumeNeeded ||= resume;
    if (!this.running || !this.active) return;
    this.clearTimer();
    if (this.polling) { this.queued = true; return; }
    void this.poll();
  }

  private update(change: Partial<ActivitySnapshot>): void {
    if (!this.running) return;
    this.snapshot = { ...this.snapshot, ...change };
    this.options.onChange?.(this.snapshot);
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private queueBoardRefresh(): void {
    this.boardRefreshNeeded = true;
    if (this.boardTimer || !this.active) return;
    this.boardTimer = setTimeout(() => {
      this.boardTimer = null;
      if (!this.running || !this.active || !this.boardRefreshNeeded) return;
      this.boardRefreshNeeded = false;
      this.options.onBoardChange?.();
    }, 350);
  }

  private async poll(): Promise<void> {
    this.polling = true;
    const controller = new AbortController();
    this.pollAbort = controller;
    const mode = !this.snapshot.initialized ? 'baseline'
      : this.resumeNeeded || Date.now() - this.lastSuccess > ACTIVITY_POLL_MS * 3 ? 'resume' : 'incremental';
    this.resumeNeeded = false;
    this.update({ loading: !this.snapshot.initialized });
    try {
      let more: boolean;
      do {
        const before = this.snapshot.latestCursor;
        const url = mode === 'incremental' ? `/api/activity?after=${encodeURIComponent(before)}&limit=50` : '/api/activity';
        const page = activityPage(await request(this.fetcher, url, controller.signal));
        if (!this.running || !this.active || controller.signal.aborted) return;
        if (mode === 'incremental' && Date.now() - this.lastSuccess > ACTIVITY_POLL_MS * 3) {
          // A slow request can outlive a connection loss without producing an offline event.
          this.resumeNeeded = true;
          this.queued = true;
          return;
        }
        if (mode !== 'incremental') {
          // A resumed latest page establishes a new history boundary. An older in-flight
          // history response must not move that cursor past the newly missing rows.
          this.historyAbort?.abort();
          this.historyAbort = null;
        }
        const merged = mergeActivityPage(this.snapshot, page, mode, this.options.viewerId);
        this.update({ ...merged.state, loading: false, error: null,
          ...(mode !== 'incremental' ? { loadingMore: false, historyError: null } : {}),
        });
        if (merged.newEvents.length) this.options.onToast?.(merged.newEvents);
        if (merged.refreshBoard || this.boardRefreshNeeded) this.queueBoardRefresh();
        more = mode === 'incremental' && page.events.length >= 50
          && compareActivityIds(this.snapshot.latestCursor, before) > 0;
        this.lastSuccess = Date.now();
      } while (more && this.running && this.active && !controller.signal.aborted);
    } catch (error) {
      if (!controller.signal.aborted && this.running) {
        this.resumeNeeded = true;
        this.update({ loading: false, error: errorText(error) });
      }
    } finally {
      this.polling = false;
      if (this.pollAbort === controller) this.pollAbort = null;
      if (this.running && this.active) {
        if (this.queued) { this.queued = false; this.refresh(); }
        else this.timer = setTimeout(() => this.refresh(), ACTIVITY_POLL_MS);
      }
    }
  }

  async loadMore(): Promise<void> {
    const before = this.snapshot.nextBefore;
    if (!this.running || this.snapshot.loadingMore || !before) return;
    const controller = new AbortController();
    this.historyAbort = controller;
    this.update({ loadingMore: true, historyError: null });
    try {
      const page = activityPage(await request(this.fetcher, `/api/activity?before=${encodeURIComponent(before)}&limit=30`, controller.signal));
      if (!this.running || controller.signal.aborted) return;
      this.update({ ...mergeActivityPage(this.snapshot, page, 'history').state, historyError: null });
    } catch (error) {
      if (!controller.signal.aborted) this.update({ historyError: errorText(error) });
    } finally {
      if (!controller.signal.aborted) this.update({ loadingMore: false });
      if (this.historyAbort === controller) this.historyAbort = null;
    }
  }

  async markRead(through = this.snapshot.latestCursor): Promise<void> {
    if (!this.running || this.snapshot.markingRead || compareActivityIds(through, this.snapshot.readCursor) <= 0) return;
    const controller = new AbortController();
    this.readAbort = controller;
    this.update({ markingRead: true, readError: null });
    try {
      await request(this.fetcher, '/api/activity', controller.signal, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ through }),
      });
      if (!this.running || controller.signal.aborted) return;
      const readCursor = maximum(this.snapshot.readCursor, through);
      this.update({ readCursor, unreadCount: this.snapshot.events.filter((event) =>
        event.actorId !== this.options.viewerId && compareActivityIds(event.id, readCursor) > 0).length });
      this.refresh(); // Get authoritative counts, including rows received while PATCH was in flight.
    } catch (error) {
      if (!controller.signal.aborted) this.update({ readError: errorText(error) });
    } finally {
      if (!controller.signal.aborted) this.update({ markingRead: false });
      if (this.readAbort === controller) this.readAbort = null;
    }
  }
}
