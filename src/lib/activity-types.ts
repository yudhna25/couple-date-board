import type { PartnerId } from '@/types/domain';

export type ActivityAction =
  | 'date.created' | 'date.updated' | 'date.deleted' | 'date.restored'
  | 'memory.deleted' | 'memory.restored' | 'todo.toggled'
  | 'card.drawn' | 'card.completed' | 'rating.saved' | 'rating.resolved'
  | 'scrapbook.saved' | 'scrapbook.reset' | 'profile.updated'
  | 'relationship.updated' | 'theme.updated' | 'hug.sent' | 'poke.sent';

export interface ActivityView {
  /** Decimal database sequence. Compare with BigInt, not lexicographically. */
  id: string;
  actorId: PartnerId;
  action: ActivityAction;
  message: string;
  createdAt: string;
  dateId?: string;
  destination: 'tab1' | 'tab2' | 'tab3' | 'tab4' | 'tab5';
}

export interface ActivityPage {
  events: ActivityView[];
  latestCursor: string;
  unreadCount: number;
  readCursor: string;
  nextBefore: string | null;
}
