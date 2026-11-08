import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  DateEventLog,
  DatePlan,
  DateRating,
  PartnerId,
  PartnerProfile,
  RandomEventCard,
  ScrapPage,
  ThemeConfig,
  DEFAULT_LOW_SCORE_THRESHOLD,
} from '@/types/domain';
import { hashPin } from '@/lib/auth';
import { EVENT_BANK } from '@/lib/event-bank';
import { SEED_DATES, SEED_EVENT_LOGS, SEED_RATINGS, SEED_THEME } from '@/lib/seed-data';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseAnonKey;

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseServiceKey) {
    return null;
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

// Seeded fallback in-memory store for instant local execution when Supabase env is not configured
export interface MemoryStore {
  partners: Record<PartnerId, PartnerProfile>;
  dates: DatePlan[];
  eventBank: RandomEventCard[];
  eventLogs: DateEventLog[];
  ratings: DateRating[];
  theme: ThemeConfig;
  relationshipStartIso: string;
  /** Scrapbook page layouts keyed by date id. */
  scrapbook: Record<string, ScrapPage>;
  /** Deleted dates still inside the undo window (with deletedAt set). */
  trash: DatePlan[];
}


const globalForStore = globalThis as unknown as { __cdbMemoryStore?: MemoryStore };

export function getMemoryStore(): MemoryStore {
  if (!globalForStore.__cdbMemoryStore) {
    globalForStore.__cdbMemoryStore = {
      relationshipStartIso: '2024-02-14T00:00:00+07:00',
      partners: {
        partner_a: {
          id: 'partner_a',
          displayName: 'Anh',
          gender: 'male',
          nicknames: [],
          email: 'anh@couple.vn',
          avatarUrl: '',
          catchphrase: 'Hôm nay muốn đi đâu nào em ơi? ✨',
          pinHash: hashPin(process.env.PARTNER_A_PIN || '1234'),
        },
        partner_b: {
          id: 'partner_b',
          displayName: 'Bé',
          gender: 'female',
          nicknames: [],
          email: 'em@couple.vn',
          avatarUrl: '',
          catchphrase: 'Đang thèm ăn đồ ngon và đi chơi đây! 🌸',
          pinHash: hashPin(process.env.PARTNER_B_PIN || '1234'),
        },
      },
      // structuredClone keeps the seed constants pristine when requests mutate the store.
      dates: structuredClone(SEED_DATES),
      eventBank: EVENT_BANK,
      eventLogs: structuredClone(SEED_EVENT_LOGS),
      ratings: structuredClone(SEED_RATINGS),
      theme: { ...SEED_THEME },
      scrapbook: {},
      trash: [],
    };
  }
  return globalForStore.__cdbMemoryStore;
}
