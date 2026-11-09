export type PartnerId = 'partner_a' | 'partner_b';
export type DateVisibility = 'public' | 'secret';
export type IntimacyLevel = 'serious' | 'relax' | 'chill' | 'cocktail' | 'travel' | 'spicy_30';
export type StageVibe = 'food' | 'move' | 'main' | 'chill' | 'surprise';
export type TimelinePhase = 'before' | 'during' | 'gap' | 'after';
export type RandomEventType = 'selfie' | 'question' | 'challenge';
export type DateStatus = 'scheduled' | 'active' | 'pending_rating' | 'archived';
export type PalettePreset = 'warm_sun' | 'romantic_rose' | 'midnight_cocktail' | 'ocean_breeze' | 'custom';
export type MascotPack = 'elements' | 'pets' | 'tarot';
export type FontPair = 'playful' | 'editorial' | 'rounded';
export type ApplyScope = 'self' | 'both';
export type ArtStyle = 'illustration' | 'anime' | 'cyberpunk' | 'retro' | 'lollipop' | 'pixel';

export const INTIMACY_LABELS: Record<IntimacyLevel, string> = {
  serious: 'Date nghiêm túc',
  relax: 'Relax day',
  chill: 'Chill day',
  cocktail: 'Cocktail day',
  travel: 'Du lịch',
  spicy_30: '30 sắc thái',
};

export const STAGE_VIBE_LABELS: Record<
  StageVibe,
  { label: string; color: string; icon: string }
> = {
  food: { label: 'Ăn uống', color: '#FC322A', icon: '🍽️' },
  move: { label: 'Di chuyển', color: '#3B82F6', icon: '🛵' },
  main: { label: 'Hoạt động chính', color: '#FFD366', icon: '⭐' },
  chill: { label: 'Chill / Tâm sự', color: '#10B981', icon: '☕' },
  surprise: { label: 'Bất ngờ', color: '#A78BFA', icon: '🎁' },
};

export const DEFAULT_LOW_SCORE_THRESHOLD = 6.0;

export type Gender = 'female' | 'male' | 'other';

export interface PartnerProfile {
  id: PartnerId;
  /** How this person is addressed on the board, e.g. "Anh", "Bé". */
  displayName: string;
  email: string;
  /** Uploaded photo as a small data URL, or empty for the gender mascot. */
  avatarUrl: string;
  catchphrase: string;
  /** Pet names; either partner can add or remove them. */
  nicknames?: string[];
  gender?: Gender;
  pinHash?: string;
}

/* ---------- Scrapbook ---------- */

export type ScrapPaper = 'cream' | 'blush' | 'grid' | 'kraft' | 'night';

export interface ScrapItem {
  id: string;
  kind: 'photo' | 'sticker' | 'text' | 'doodle';
  /** Centre position and width as % of the page, so a page renders identically at any size. */
  x: number;
  y: number;
  w: number;
  rot: number;
  z: number;
  /** photo: data URL; sticker: art key; doodle: doodle key. */
  src?: string;
  text?: string;
  color?: string;
  font?: 'hand' | 'serif' | 'sans';
}

export interface ScrapPage {
  paper: ScrapPaper;
  items: ScrapItem[];
  updatedAt?: string;
}

export interface TodoItem {
  id: string;
  text: string;
  doneByA: boolean;
  doneByB: boolean;
}

export interface DateStage {
  id: string;
  dateId: string;
  sortOrder: number;
  startAt: string;
  endAt: string;
  title: string;
  vibe: StageVibe;
  locationName: string;
  mapUrl?: string;
  dresscode?: string;
  description?: string;
  todos: TodoItem[];
}

export interface DatePlan {
  id: string;
  creatorId: PartnerId;
  title: string;
  visibility: DateVisibility;
  revealAt: string | null;
  vibe: IntimacyLevel | null;
  status: DateStatus;
  createdAt: string;
  stages: DateStage[];
  isLockedSecret?: boolean;
  firstStageStartAt?: string;
  /** Set while the date sits in the 5-minute undo window after being deleted. */
  deletedAt?: string | null;
  deletedBy?: PartnerId | null;
}

/** A recently deleted date as the board shows it: enough to offer "Hoàn tác" with a countdown. */
export interface TrashedDate {
  id: string;
  title: string;
  kind?: 'date' | 'memory';
  deletedAt: string;
  deletedBy: PartnerId | null;
  /** Milliseconds left in the undo window, measured on the server so client clocks do not matter. */
  remainingMs: number;
}

export interface CreateDateStageInput {
  startAt: string;
  endAt: string;
  title: string;
  vibe: StageVibe;
  locationName: string;
  mapUrl?: string;
  dresscode?: string;
  description?: string;
  todos?: TodoItem[];
}

export interface CreateDateInput {
  creatorId?: PartnerId;
  title: string;
  visibility: DateVisibility;
  revealAt?: string | null;
  vibe: IntimacyLevel;
  stages: CreateDateStageInput[];
}

/** Finer label for a card: "Chọn 1 trong 2", a mini game, a secret mission… */
export type EventFlavor = 'pick' | 'who' | 'quick' | 'game' | 'secret';

export interface RandomEventCard {
  id: string;
  /** 'all' cards can turn up on any kind of date. */
  level: IntimacyLevel | 'all';
  type: RandomEventType;
  promptText: string;
  flavor?: EventFlavor;
}

export interface DateEventLog {
  id: string;
  dateId: string;
  eventId: string;
  type: RandomEventType;
  promptText: string;
  mediaUrl?: string;
  answerText?: string;
  completedAt: string;
}

export interface DateRating {
  id: string;
  dateId: string;
  partnerId: PartnerId;
  score: number;
  comment: string;
  lowScoreReason: string | null;
  /** Set once the couple has talked it through; the note then leaves the reminders list. */
  resolvedAt?: string | null;
  createdAt: string;
}

export interface ThemeConfig {
  /** Older saved themes use the original Illustration world. */
  artStyle?: ArtStyle;
  palettePreset: PalettePreset;
  customVars?: Partial<Record<'--bg' | '--card' | '--sun' | '--hot' | '--violet', string>>;
  mascotPack: MascotPack;
  ribbonText: string;
  fontPair: FontPair;
  applyScope: ApplyScope;
  lowScoreThreshold: number;
}
