import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  DateEventLog,
  DatePlan,
  DateRating,
  PartnerId,
  PartnerProfile,
  RandomEventCard,
  ThemeConfig,
  DEFAULT_LOW_SCORE_THRESHOLD,
} from '@/types/domain';
import { hashPin } from '@/lib/auth';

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
          displayName: 'Anh Yêu',
          email: 'anh@couple.vn',
          avatarUrl: '/chars/earth.svg',
          catchphrase: 'Hôm nay muốn đi đâu nào em ơi? ✨',
          pinHash: hashPin('1234'),
        },
        partner_b: {
          id: 'partner_b',
          displayName: 'Em Yêu',
          email: 'em@couple.vn',
          avatarUrl: '/chars/fire.svg',
          catchphrase: 'Đang thèm ăn đồ ngon và đi chơi đây! 🌸',
          pinHash: hashPin('1234'),
        },
      },
      dates: [
        {
          id: 'date-demo-1',
          creatorId: 'partner_a',
          title: 'Date Kỷ Niệm Tháng 11',
          visibility: 'public',
          revealAt: null,
          vibe: 'serious',
          status: 'scheduled',
          createdAt: '2026-11-05T10:00:00+07:00',
          stages: [
            {
              id: 'st-demo-1',
              dateId: 'date-demo-1',
              sortOrder: 0,
              startAt: '2026-11-07T17:00:00+07:00',
              endAt: '2026-11-07T18:15:00+07:00',
              title: 'Đón nhau & Dạo phố hoàng hôn',
              vibe: 'move',
              locationName: 'Công viên Bến Bạch Đằng, Q.1',
              mapUrl: 'https://maps.google.com/?q=Ben+Bach+Dang+Park',
              dresscode: 'Smart Casual tông Kem / Trắng',
              description: 'Đi bộ ngắm hoàng hôn bên sông Sài Gòn và chụp ảnh Polaroid.',
              todos: [
                { id: 'td-1', text: 'Mang máy ảnh film / sạc đầy pin điện thoại', doneByA: true, doneByB: false },
                { id: 'td-2', text: 'Chuẩn bị hoa nhỏ tặng người thương', doneByA: true, doneByB: true },
              ],
            },
            {
              id: 'st-demo-2',
              dateId: 'date-demo-1',
              sortOrder: 1,
              startAt: '2026-11-07T18:15:00+07:00',
              endAt: '2026-11-07T20:30:00+07:00',
              title: 'Bữa tối nến & Rượu vang',
              vibe: 'food',
              locationName: 'Bistro Song Vie, Thảo Điền',
              mapUrl: 'https://maps.google.com/?q=Thao+Dien+Bistro',
              dresscode: 'Smart Casual tông Kem / Trắng',
              description: 'Thưởng thức Steak & Pasta ở bàn ban công đã đặt trước.',
              todos: [
                { id: 'td-3', text: 'Đọc mã đặt bàn #COUPLE11 tại quầy lễ tân', doneByA: false, doneByB: false },
              ],
            },
            {
              id: 'st-demo-3',
              dateId: 'date-demo-1',
              sortOrder: 2,
              startAt: '2026-11-07T20:45:00+07:00',
              endAt: '2026-11-07T22:30:00+07:00',
              title: 'Acoustic & Cocktail Đêm',
              vibe: 'surprise',
              locationName: 'Hidden Speakeasy Bar, Q.1',
              mapUrl: 'https://maps.google.com/?q=Speakeasy+Bar+Saigon',
              dresscode: 'Khoác thêm cardigan nhẹ',
              description: 'Nhâm nhi 2 ly cocktail đặc chế riêng cho cặp đôi.',
              todos: [],
            },
          ],
        },
        {
          id: 'date-demo-2',
          creatorId: 'partner_a',
          title: 'Chuyến Vi Vu Bí Mật Cuối Tuần',
          visibility: 'secret',
          revealAt: '2026-11-14T07:00:00+07:00',
          vibe: 'travel',
          status: 'scheduled',
          createdAt: '2026-11-06T14:20:00+07:00',
          stages: [
            {
              id: 'st-demo-21',
              dateId: 'date-demo-2',
              sortOrder: 0,
              startAt: '2026-11-14T09:00:00+07:00',
              endAt: '2026-11-14T12:00:00+07:00',
              title: 'Khởi hành đi Glamping thông reo',
              vibe: 'main',
              locationName: 'Cloud Glamping Đà Lạt',
              dresscode: 'Áo len ấm + Giày sneaker',
              description: 'Chuyến đi trốn phố thị bí mật dành riêng cho hai đứa.',
              todos: [{ id: 'td-21', text: 'Soạn vali đồ ấm cho 2 ngày 1 đêm', doneByA: true, doneByB: false }],
            },
          ],
        },
        {
          id: 'date-demo-3',
          creatorId: 'partner_b',
          title: 'Chill Day Cafe & Gốm Thủ Công',
          visibility: 'public',
          revealAt: null,
          vibe: 'chill',
          status: 'scheduled',
          createdAt: '2026-11-07T09:00:00+07:00',
          stages: [
            {
              id: 'st-demo-31',
              dateId: 'date-demo-3',
              sortOrder: 0,
              startAt: '2026-11-21T14:00:00+07:00',
              endAt: '2026-11-21T17:00:00+07:00',
              title: 'Workshop Làm Cốc Gốm Đôi',
              vibe: 'chill',
              locationName: 'Hiên Nhà Studio, Quận 3',
              dresscode: 'Đồ thoải mái dễ vận động',
              description: 'Tự tay nặn và vẽ cốc đôi khắc tên hai đứa.',
              todos: [],
            },
          ],
        },
        {
          id: 'date-mem-1',
          creatorId: 'partner_b',
          title: 'Đêm Cocktail & Phim Ngoài Trời',
          visibility: 'public',
          revealAt: null,
          vibe: 'cocktail',
          status: 'archived',
          createdAt: '2026-10-18T10:00:00+07:00',
          stages: [
            {
              id: 'st-mem-1',
              dateId: 'date-mem-1',
              sortOrder: 0,
              startAt: '2026-10-24T18:30:00+07:00',
              endAt: '2026-10-24T21:30:00+07:00',
              title: 'Rạp chiếu phim sân thượng & Tapas',
              vibe: 'main',
              locationName: 'Rooftop Cinema Thảo Điền',
              dresscode: 'Retro Vintage',
              description: 'Xem bộ phim kinh điển About Time dưới bầu trời sao.',
              todos: [],
            },
          ],
        },
      ],
      eventBank: DEFAULT_EVENT_BANK,
      eventLogs: [
        {
          id: 'log-mem-1',
          dateId: 'date-mem-1',
          eventId: 'ev-cok-01',
          type: 'question',
          promptText: 'Nếu vị tình yêu của hai đứa là một ly cocktail, nó sẽ mang hương vị gì?',
          answerText: 'Vị chanh dây chua ngọt đầu môi nhưng hậu vị rượu rum ấm nồng kéo dài mãi!',
          completedAt: '2026-10-24T19:45:00+07:00',
        },
        {
          id: 'log-mem-2',
          dateId: 'date-mem-1',
          eventId: 'ev-cok-03',
          type: 'challenge',
          promptText: 'Chạm nhẹ đầu mũi vào nhau trong 10 giây và mỉm cười.',
          answerText: 'Đã hoàn thành thử thách! (+1 Kỷ niệm)',
          completedAt: '2026-10-24T20:20:00+07:00',
        },
      ],
      ratings: [
        {
          id: 'rat-mem-a',
          dateId: 'date-mem-1',
          partnerId: 'partner_a',
          score: 9.0,
          comment: 'Phim siêu cảm động, nắm tay em suốt buổi chiếu thích lắm!',
          lowScoreReason: null,
          createdAt: '2026-10-24T22:30:00+07:00',
        },
        {
          id: 'rat-mem-b',
          dateId: 'date-mem-1',
          partnerId: 'partner_b',
          score: 5.5,
          comment: 'Không gian đẹp nhưng lúc về hơi mệt vì kẹt xe và gió lạnh.',
          lowScoreReason: 'Sân thượng tối gió hơi lạnh mà tụi mình quên mang áo khoác, lần sau nhớ dặn nhau mang áo ấm nha!',
          createdAt: '2026-10-24T22:35:00+07:00',
        },
      ],
      theme: {
        palettePreset: 'warm_sun',
        mascotPack: 'elements',
        ribbonText: 'ANH ♥ EM  ✦  OUR DATE BOARD',
        fontPair: 'playful',
        applyScope: 'both',
        lowScoreThreshold: DEFAULT_LOW_SCORE_THRESHOLD,
      },
    };
  }
  return globalForStore.__cdbMemoryStore;
}
