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

const DEFAULT_EVENT_BANK: RandomEventCard[] = [
  { id: 'ev-ser-01', level: 'serious', type: 'question', promptText: 'Điều gì ở đối phương trong tuần qua làm bạn cảm thấy ấm lòng và biết ơn nhất?' },
  { id: 'ev-ser-02', level: 'serious', type: 'selfie', promptText: 'Cùng tựa trán vào nhau, nhắm mắt nhẹ và chụp một tấm selfie thật dịu dàng nhé.' },
  { id: 'ev-ser-03', level: 'serious', type: 'challenge', promptText: 'Nắm tay đối phương và nói ra 3 phẩm chất bạn trân trọng nhất ở người ấy.' },
  { id: 'ev-rel-01', level: 'relax', type: 'question', promptText: 'Điều gì đang khiến bạn cảm thấy hơi căng thẳng gần đây và bạn muốn được xoa dịu như thế nào?' },
  { id: 'ev-rel-02', level: 'relax', type: 'selfie', promptText: 'Chụp một bức ảnh hai đứa đang làm mặt ngố hoặc cười tít mắt thoải mái nhất.' },
  { id: 'ev-rel-03', level: 'relax', type: 'challenge', promptText: 'Massage nhẹ vai hoặc xoa tay cho đối phương trong 2 phút để xua tan mệt mỏi.' },
  { id: 'ev-chi-01', level: 'chill', type: 'question', promptText: 'Kỷ niệm đi dạo hoặc đi cà phê nào giữa hai đứa làm bạn nhớ mãi không quên?' },
  { id: 'ev-chi-02', level: 'chill', type: 'selfie', promptText: 'Selfie check-in góc quán chill với hai bàn tay tạo hình trái tim nhỏ.' },
  { id: 'ev-chi-03', level: 'chill', type: 'challenge', promptText: 'Đút cho nhau một miếng bánh hoặc nhấp chung một ngụm trà thật tình cảm.' },
  { id: 'ev-cok-01', level: 'cocktail', type: 'question', promptText: 'Nếu vị tình yêu của hai đứa là một ly cocktail, nó sẽ mang hương vị gì?' },
  { id: 'ev-cok-02', level: 'cocktail', type: 'selfie', promptText: 'Cụng ly cocktail/mocktail dưới ánh đèn mờ ảo và chụp lại khoảnh khắc lấp lánh.' },
  { id: 'ev-cok-03', level: 'cocktail', type: 'challenge', promptText: 'Chạm nhẹ đầu mũi vào nhau trong 10 giây và mỉm cười.' },
  { id: 'ev-trv-01', level: 'travel', type: 'question', promptText: 'Chuyến đi xa nào cùng nhau mà bạn muốn lên kế hoạch thực hiện sớm nhất?' },
  { id: 'ev-trv-02', level: 'travel', type: 'selfie', promptText: 'Selfie toàn cảnh với hậu cảnh là con đường hoặc bầu trời nơi hai đứa ghé qua.' },
  { id: 'ev-trv-03', level: 'travel', type: 'challenge', promptText: 'Chọn mua cho đối phương một món quà lưu niệm nhỏ bất kỳ mang đậm dấu ấn nơi này.' },
  { id: 'ev-spi-01', level: 'spicy_30', type: 'question', promptText: 'Hành động cử chỉ thân mật nào của đối phương làm bạn tan chảy hoặc tim đập nhanh nhất?' },
  { id: 'ev-spi-02', level: 'spicy_30', type: 'selfie', promptText: 'Selfie ánh nhìn đắm đuối đầy mê hoặc dành cho đối phương qua camera trước.' },
  { id: 'ev-spi-03', level: 'spicy_30', type: 'challenge', promptText: 'Hôn nhẹ lên trán, sau đó lên mũi, hai bên má và dừng lại ở môi thật chậm rãi.' },
];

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
      eventBank: DEFAULT_EVENT_BANK,
      eventLogs: structuredClone(SEED_EVENT_LOGS),
      ratings: structuredClone(SEED_RATINGS),
      theme: { ...SEED_THEME },
      scrapbook: {},
      trash: [],
    };
  }
  return globalForStore.__cdbMemoryStore;
}
