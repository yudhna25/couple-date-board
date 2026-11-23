const TILE_HEIGHT = 192;
const FONT_SIZE = 112;
const FLEURON = '❦';
const MAX_TILE_CACHE = 16;
const tileCache = new Map<string, HTMLCanvasElement>();

export function clearVelvetTileCache(): void {
  tileCache.clear();
}

export function velvetTokens(text: string): { kind: 'text' | 'fleuron'; value: string }[] {
  const tokens: { kind: 'text' | 'fleuron'; value: string }[] = [];
  for (const [i, part] of text.split(/([♥✦❦♡★☆•·|])/u).entries()) {
    const value = part.trim();
    if (i % 2) tokens.push({ kind: 'fleuron', value: FLEURON });
    else if (value) tokens.push({ kind: 'text', value });
  }
  return tokens;
}

function vine(ctx: CanvasRenderingContext2D, width: number, center: number, dir: number) {
  const repeats = Math.max(1, Math.round(width / 170));
  const period = width / repeats;
  const yAt = (x: number) => center + dir * 6 * Math.sin(x / period * Math.PI * 2);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-4, yAt(-4));
  for (let x = -1; x <= width + 4; x += 3) ctx.lineTo(x, yAt(x));
  ctx.stroke();
  for (let i = 0; i < repeats * 3; i++) {
    const x = (i + 0.5) * period / 3;
    const y = yAt(x);
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + 4, y);
    ctx.lineTo(x - 7, y + (i % 2 ? 15 : -15));
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < repeats; i++) {
    const x = (i + 0.25) * period;
    ctx.beginPath();
    ctx.ellipse(x + 11, yAt(x) - dir * 8, 11, 4.2, -dir * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** An RGB mask tile: letters in red, thorn embroidery in green, letter glow in blue. */
export function buildVelvetTile(text: string, font: string, ribbonWidth = 0, dpr = 1): HTMLCanvasElement {
  const key = `${text}\0${font}\0${ribbonWidth}\0${dpr}`;
  const cached = tileCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Velvet text canvas unavailable');
  const fontSpec = `600 ${FONT_SIZE}px ${font}`;
  ctx.font = fontSpec;
  const cap = ctx.measureText('H').actualBoundingBoxAscent || FONT_SIZE * 0.66;
  const gap = FONT_SIZE * 0.5;
  const fleuronWidth = FONT_SIZE * 0.6;
  const tokens = velvetTokens(text.normalize('NFC'));
  if (!tokens.length) tokens.push({ kind: 'text', value: 'OUR DATE BOARD' });
  if (tokens.at(-1)?.kind === 'text') tokens.push({ kind: 'fleuron', value: FLEURON });
  const items: { x: number; letter: string | null }[] = [];
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let cursor = gap / 2;
  for (const token of tokens) {
    if (token.kind === 'fleuron') {
      items.push({ x: cursor + fleuronWidth / 2, letter: null });
      cursor += fleuronWidth + gap;
      continue;
    }
    for (const { segment } of segmenter.segment(token.value)) {
      items.push({ x: cursor, letter: segment });
      cursor += ctx.measureText(segment).width + FONT_SIZE * 0.2;
    }
    cursor += gap - FONT_SIZE * 0.2;
  }

  const width = Math.ceil(cursor - gap / 2);
  const scale = Math.min(1, 4096 / width);
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(TILE_HEIGHT * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width / scale, canvas.height / scale);
  ctx.globalCompositeOperation = 'lighter';
  ctx.font = fontSpec;
  ctx.textBaseline = 'alphabetic';
  const baseline = TILE_HEIGHT / 2 + cap / 2;
  const petal = new Path2D('M0 .42C-.16 .26 -.44 .08 -.4 -.16C-.37 -.34 -.14 -.38 0 -.22C.14 -.38 .37 -.34 .4 -.16C.44 .08 .16 .26 0 .42Z M0 -.13Q.035 .08 0 .3Q-.035 .08 0 -.13Z');
  const stem = new Path2D('M0 -.22C.02 -.42 -.1 -.58 -.3 -.58C-.46 -.58 -.5 -.42 -.38 -.36');
  const draw = (color: string, offset: number, glow: boolean) => {
    ctx.fillStyle = ctx.strokeStyle = color;
    for (const { x, letter } of items) {
      if (letter !== null) {
        ctx.fillText(letter, x - offset, baseline);
      } else {
        ctx.save();
        ctx.translate(x - offset, TILE_HEIGHT / 2);
        ctx.scale(FONT_SIZE * 0.62, FONT_SIZE * 0.62);
        ctx.rotate(-0.5);
        if (!glow) ctx.fillStyle = ctx.strokeStyle = '#ff0';
        ctx.fill(petal, 'evenodd');
        ctx.lineWidth = 0.075;
        ctx.lineCap = 'round';
        ctx.stroke(stem);
        ctx.restore();
      }
    }
  };
  // Move the sharp glyph off canvas so only its blue shadow lands in the mask.
  const shadowOffset = 20000;
  ctx.save();
  ctx.shadowColor = '#00f';
  ctx.shadowBlur = 26 * scale;
  ctx.shadowOffsetX = shadowOffset * scale;
  draw('#00f', shadowOffset, true);
  ctx.restore();
  draw('#f00', 0, false);
  ctx.fillStyle = ctx.strokeStyle = '#0f0';
  vine(ctx, width, 22, 1);
  vine(ctx, width, TILE_HEIGHT - 22, -1);
  if (tileCache.size >= MAX_TILE_CACHE) {
    const oldest = tileCache.keys().next().value;
    if (oldest !== undefined) tileCache.delete(oldest);
  }
  tileCache.set(key, canvas);
  return canvas;
}
