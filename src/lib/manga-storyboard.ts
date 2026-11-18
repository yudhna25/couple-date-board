import type { DateStage, IntimacyLevel, StageVibe } from '@/types/domain';

export type Shot = 'wide' | 'insert' | 'close' | 'tall';
export type Split = 'full' | '55/45' | '40/60' | '50/50-diagonal' | '64/36' | 'inset';
export type Slot = 'caption' | 'kakimoji' | 'balloon' | 'cloud';
export type SceneState = 'past' | 'live' | 'upcoming';
export type SlotRect = readonly [x: number, y: number, width: number, height: number];

interface PanelLayout {
  shot: Shot;
  /** A null rect places this slot on a separate lettering strip, outside the artwork. */
  slots: Partial<Record<Slot, SlotRect | null>>;
}

type IllustratedPanel = PanelLayout & { image: PanelImage | null; photo?: never };
export type Panel = IllustratedPanel | (PanelLayout & { photo: string; image?: never });

export interface Row {
  split: Split;
  gutter: 'straight' | 'diagonal';
  panels: Panel[];
}

export interface Scene {
  stageId: string;
  state: SceneState;
  rows: Row[];
}

export interface PanelImage {
  src: string;
  w: number;
  h: number;
  focus: readonly number[];
  safe: readonly number[];
}

export interface PanelSet {
  id: string;
  label: string;
  keywords: readonly string[];
  stageVibes: readonly string[];
  dateVibes: readonly string[] | null;
  shots: Readonly<Record<Shot, readonly PanelImage[]>>;
}

export interface StoryboardManifest {
  version: number;
  sets: readonly PanelSet[];
}

type StageDetails = Pick<DateStage, 'title' | 'vibe'> & Partial<Pick<DateStage, 'locationName'>>;
type DateVibe = IntimacyLevel | null;
type StoryboardStage = StageDetails & Pick<DateStage, 'id'> & Partial<Pick<DateStage, 'description' | 'todos'>>;

interface DirectScenesInput {
  stages: readonly StoryboardStage[];
  states: readonly SceneState[];
  dateVibe: DateVibe;
  seed: number | string;
  manifest: StoryboardManifest;
  photos?: ReadonlyMap<string, readonly string[]>;
}

export function normalise(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}

function words(value: string): string {
  return ` ${value.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
}

const broadKeywords = new Set(['an', 'quan', 'nha', 'ho', 'bai', 'song', 'nghi', 'ngu']);
// These phrases lose a meaningful distinction when reduced to manifest spelling.
const accentedPhrases = new Map([
  [' cho em ', / chở em /],
  [' cho dem ', / (?:chợ đêm|cho dem) /],
  [' di boi ', / (?:đi bơi|di boi) /],
  [' di dao ', / (?:đi dạo|di dao) /],
]);

function keywordMatch(value: string, sets: readonly PanelSet[], dateVibe: DateVibe) {
  const text = words(normalise(value));
  const original = words(value.toLowerCase().normalize('NFC'));
  let best: { id: string; broad: boolean; position: number; length: number } | undefined;
  for (const set of sets) {
    for (const keyword of set.keywords) {
      const phrase = words(normalise(keyword));
      if (phrase === '  ') continue;
      const accented = accentedPhrases.get(phrase);
      const at = accented ? original.search(accented) : text.indexOf(phrase);
      if (at < 0) continue;
      if (dateVibe === 'cocktail' && set.id === 'rooftop-bar') return { id: set.id, broad: false };
      // A concrete activity outranks a generic cue such as “ăn” or “quán”.
      const broad = broadKeywords.has(phrase.trim());
      const position = at + (broad ? text.length : 0);
      if (!best || position < best.position || (position === best.position && phrase.length > best.length)) {
        best = { id: set.id, broad, position, length: phrase.length };
      }
    }
  }
  return best;
}

function allowed(set: PanelSet, dateVibe: DateVibe): boolean {
  if (set.id === 'romance' && dateVibe !== 'spicy_30') return false;
  return set.dateVibes === null || (dateVibe !== null && set.dateVibes.includes(dateVibe));
}

export function classifyStage(stage: StageDetails, dateVibe: DateVibe, manifest: StoryboardManifest): string {
  const sets = manifest.sets.filter((set) => allowed(set, dateVibe));
  const dateDefault = dateVibe === 'spicy_30' ? 'romance' : dateVibe === 'cocktail' ? 'rooftop-bar' : null;
  const title = keywordMatch(stage.title, sets, dateVibe);
  if (title && !title.broad) return title.id;
  const location = keywordMatch(stage.locationName ?? '', sets, dateVibe);
  if (location && !location.broad) return location.id;
  return title?.id
    ?? location?.id
    ?? sets.find((set) => set.id === dateDefault)?.id
    ?? sets.find((set) => set.stageVibes.includes(stage.vibe))?.id
    ?? 'emotion';
}

const openingShots: Record<StageVibe, readonly Shot[]> = {
  food: ['insert', 'close', 'wide'],
  move: ['wide', 'insert', 'close'],
  main: ['wide', 'insert', 'close'],
  chill: ['wide', 'insert', 'close'],
  surprise: ['close', 'insert', 'wide'],
};
const detailShots: readonly Shot[] = ['close', 'insert', 'wide'];
const straightSplits: readonly Split[] = ['55/45', '40/60', '64/36', 'inset'];
const diagonalSplits: readonly Split[] = ['50/50-diagonal', '55/45'];

function seededIndex(key: string, length: number): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193);
  return (hash >>> 0) % length;
}

function pickPanel(
  sets: readonly (PanelSet | undefined)[],
  shots: readonly Shot[],
  used: Set<string>,
  seed: string,
): IllustratedPanel {
  for (const set of sets) {
    if (!set) continue;
    for (const shot of shots) {
      const available = set.shots[shot].filter(({ src }) => !used.has(src));
      if (!available.length) continue;
      const image = available[seededIndex(seed, available.length)];
      used.add(image.src);
      return { shot, image, slots: {} };
    }
  }
  return { shot: shots[0], image: null, slots: {} };
}

function letteringArea({ image }: IllustratedPanel): SlotRect | null {
  if (!image) return [0.06, 0.06, 0.88, 0.88];
  const [x, y, w, h] = image.safe;
  return w > 0 && h > 0 ? [x, y, w, h] : null;
}

function placeSlots(area: SlotRect | null, keys: readonly Slot[]): PanelLayout['slots'] {
  const slots: PanelLayout['slots'] = {};
  // Reserve one fifth of the source height per shared slot. A lone slot gets the whole area.
  const overArt = area ? Math.min(keys.length, Math.max(1, Math.floor(area[3] / 0.2))) : 0;
  keys.forEach((slot, index) => {
    if (!area || index >= overArt) {
      slots[slot] = null;
      return;
    }
    const [x, y, w, h] = area;
    const slice = h / overArt;
    slots[slot] = [x, y + slice * (index + 0.05), w, slice * 0.9];
  });
  return slots;
}

function letterPair(stage: StoryboardStage, opening: IllustratedPanel, detail: IllustratedPanel): void {
  const openingArea = letteringArea(opening);
  const detailArea = letteringArea(detail);
  const openingSlots: Slot[] = ['caption'];
  const detailSlots: Slot[] = [];
  (detailArea ? detailSlots : openingSlots).push('kakimoji');
  const hasNote = Boolean(stage.description?.trim());
  const speaks = (panel: IllustratedPanel) => panel.image && panel.shot !== 'insert' && letteringArea(panel);
  const speaker = speaks(detail) ? detailSlots : speaks(opening) ? openingSlots : null;
  if (hasNote) speaker?.push('balloon');
  opening.slots = placeSlots(openingArea, openingSlots);
  detail.slots = placeSlots(detailArea, detailSlots);
  if (hasNote && !speaker) detail.slots.balloon = null;
  if (stage.todos?.length) detail.slots.cloud = null;
}

export function directScenes({ stages, states, dateVibe, seed, manifest, photos }: DirectScenesInput): Scene[] {
  const byId = new Map(manifest.sets.filter((set) => allowed(set, dateVibe)).map((set) => [set.id, set]));
  const emotion = byId.get('emotion');
  const used = new Set<string>();
  let lastOpening: Shot | undefined;
  let lastSplit: Split | undefined;
  // Reserve both lead-in panels for every stage before any live stage can claim extra art.
  const planned = stages.map((stage, index) => {
    const state = states[index] ?? 'upcoming';
    const key = `${seed}:${stage.id}`;
    const set = byId.get(classifyStage(stage, dateVibe, manifest));
    const pools = [set, emotion];
    const openings = (openingShots[stage.vibe] ?? openingShots.main).filter((shot) => shot !== lastOpening);
    const opening = pickPanel(pools, openings, used, `${key}:open`);
    const details = detailShots.filter((shot) => shot !== opening.shot);
    const detail = pickPanel(pools, details, used, `${key}:detail`);
    letterPair(stage, opening, detail);
    const diagonal = stage.vibe === 'move' || stage.vibe === 'food';
    const splits = (diagonal ? diagonalSplits : straightSplits).filter((split) => split !== lastSplit);
    const split = splits[seededIndex(`${key}:split`, splits.length)];
    lastOpening = opening.shot;
    lastSplit = split;
    const row: Row = { split, gutter: diagonal ? 'diagonal' : 'straight', panels: [opening, detail] };
    return { stageId: stage.id, state, row, set, key };
  });

  return planned.map(({ stageId, state, row, set, key }) => {
    const rows = [row];
    const availablePhotos = state === 'past' ? photos?.get(stageId)?.filter((src) => src && !used.has(src)) : undefined;
    if (availablePhotos?.length) {
      const photo = availablePhotos[seededIndex(`${key}:photo`, availablePhotos.length)];
      const index = row.panels[1].shot === 'wide' ? 0 : 1;
      const { shot, slots } = row.panels[index];
      row.panels[index] = { shot, photo, slots: placeSlots(null, Object.keys(slots) as Slot[]) };
      used.add(photo);
    }
    if (state === 'live') {
      const tall = pickPanel([set], ['tall'], used, `${key}:tall`);
      const wideOrDetail = ['wide', 'close', 'insert'] as const;
      const shots = wideOrDetail.filter((shot) => shot !== row.panels[1].shot);
      const payoff = tall.image ? tall : pickPanel([set, emotion], shots, used, `${key}:live`);
      payoff.slots = placeSlots(letteringArea(payoff), ['kakimoji']);
      rows.push({ split: 'full', gutter: 'straight', panels: [payoff] });
    }
    return { stageId, state, rows };
  });
}
