import type { TimedPath } from './timing';

export interface WeaveOptions {
  w: number;
  h: number;
  cell: number;
  lines: TimedPath[];
  piece(x: number, y: number): number;
  wall(x: number, y: number): boolean;
  speed: readonly number[];
  finale: readonly (readonly [number, number])[];
  maxSpread: number;
}

export interface Weave {
  gw: number;
  gh: number;
  cell: number;
  T: Float32Array;
  D: Float32Array;
}

export function buildWeave(o: WeaveOptions): Weave {
  const { cell, maxSpread } = o;
  const gw = Math.ceil(o.w / cell), gh = Math.ceil(o.h / cell);
  const T = new Float32Array(gw * gh).fill(Infinity);
  const D = new Float32Array(T.length).fill(1e4);
  const pieces = new Uint8Array(T.length);
  const wall = 255;
  for (let y = 0; y < gh; y++) {
    const cy = (y + 0.5) * cell;
    for (let x = 0; x < gw; x++) {
      const cx = (x + 0.5) * cell;
      pieces[y * gw + x] = o.wall(cx, cy) ? wall : o.piece(cx, cy);
    }
  }

  for (const { pts, kinds, tt } of o.lines) {
    for (let i = 0; i < kinds.length; i++) {
      if (kinds[i] !== 2) continue;
      const ax = pts[2 * i], ay = pts[2 * i + 1], bx = pts[2 * i + 2], by = pts[2 * i + 3];
      const dx = bx - ax, dy = by - ay;
      const endX = Math.floor(bx / cell), endY = Math.floor(by / cell);
      const stepX = Math.sign(dx), stepY = Math.sign(dy);
      const spanX = cell / Math.abs(dx), spanY = cell / Math.abs(dy);
      let x = Math.floor(ax / cell), y = Math.floor(ay / cell);
      let nextX = dx ? ((x + Number(dx > 0)) * cell - ax) / dx : Infinity;
      let nextY = dy ? ((y + Number(dy > 0)) * cell - ay) / dy : Infinity;
      let u = 0;
      // Visit the cells intersected by the line, using the time it enters each cell.
      for (;;) {
        if (x >= 0 && x < gw && y >= 0 && y < gh) {
          const j = y * gw + x;
          const t = tt[i] + (tt[i + 1] - tt[i]) * u;
          if (pieces[j] !== wall && t < T[j]) {
            T[j] = t;
            D[j] = 0;
          }
        }
        if (x === endX && y === endY) break;
        const tx = x === endX ? Infinity : nextX;
        const ty = y === endY ? Infinity : nextY;
        u = Math.min(1, tx, ty);
        if (tx <= ty) {
          x += stepX;
          nextX += spanX;
        }
        if (ty <= tx) {
          y += stepY;
          nextY += spanY;
        }
      }
    }
  }

  const diagonal = cell * Math.SQRT2;
  const axialTimes = o.speed.map((speed) => cell / speed);
  const diagonalTimes = o.speed.map((speed) => diagonal / speed);
  const relax = (j: number, i: number, piece: number, step: number, time: number) => {
    if (pieces[i] !== piece) return;
    const arrival = Math.fround(T[i] + time);
    if (arrival < T[j]) {
      // The free spread runs everywhere; cells past maxSpread are moved into the finale below, keeping this order.
      T[j] = arrival;
      D[j] = D[i] + step;
    }
  };
  const sweep = (direction: 1 | -1) => {
    const dy = gw * direction;
    const startX = direction > 0 ? 0 : gw - 1, endX = direction > 0 ? gw : -1;
    const startY = direction > 0 ? 0 : gh - 1, endY = direction > 0 ? gh : -1;
    for (let y = startY; y !== endY; y += direction) {
      const row = y * gw;
      for (let x = startX; x !== endX; x += direction) {
        const j = row + x, piece = pieces[j];
        // Directly drawn cells wait for their own stroke even if a nearby stroke arrived first.
        if (piece === wall || D[j] === 0) continue;
        const axialTime = axialTimes[piece], diagonalTime = diagonalTimes[piece];
        if (x !== startX) relax(j, j - direction, piece, cell, axialTime);
        if (y !== startY) {
          relax(j, j - dy, piece, cell, axialTime);
          if (x !== startX) relax(j, j - dy - direction, piece, diagonal, diagonalTime);
          if (x + direction !== endX) relax(j, j - dy + direction, piece, diagonal, diagonalTime);
        }
      }
    }
  };
  for (let i = 0; i < 2; i++) {
    sweep(1);
    sweep(-1);
  }

  const rounded = new Float32Array(1);
  const bits = new Uint32Array(rounded.buffer);
  const deadlines = o.finale.map(([, end]) => {
    rounded[0] = end;
    // A finale cap such as 9.85 s can round up when stored in T.
    if (rounded[0] > end) bits[0]--;
    return rounded[0];
  });
  // The span of the free spread over each piece's far cloth, which the finale replays in order.
  const farFirst = o.finale.map(() => Infinity), farLast = o.finale.map(() => -Infinity);
  for (let j = 0; j < T.length; j++) {
    const piece = pieces[j];
    if (piece === wall || D[j] <= maxSpread || T[j] === Infinity) continue;
    if (T[j] < farFirst[piece]) farFirst[piece] = T[j];
    if (T[j] > farLast[piece]) farLast[piece] = T[j];
  }
  for (let j = 0; j < T.length; j++) {
    const piece = pieces[j];
    if (piece === wall) continue;
    const [fa, fb] = o.finale[piece];
    if (T[j] === Infinity) {
      T[j] = deadlines[piece];
      D[j] = 99;
      continue;
    }
    if (D[j] > maxSpread) {
      // Too far from any line to grow before the finale: it comes in during the finale, in the order the cloth would have reached it.
      const line = T[j] - D[j] / o.speed[piece];
      const rank = (T[j] - farFirst[piece]) / ((farLast[piece] - farFirst[piece]) || 1);
      T[j] = Math.min(deadlines[piece], Math.max(fa + (fb - fa) * rank, line + 0.08));
      continue;
    }
    if (D[j] > 3) {
      const x = j % gw, y = Math.floor(j / gw);
      T[j] += 0.09 * (((x + 2 * y) & 3) / 3);
    }
    if (T[j] > fa) {
      const line = T[j] - D[j] / o.speed[piece];
      T[j] = Math.min(T[j], Math.max(fa + (fb - fa) * (1 - Math.exp(-(T[j] - fa) / 0.8)), line + 0.08));
    }
  }
  return { gw, gh, cell, T, D };
}
