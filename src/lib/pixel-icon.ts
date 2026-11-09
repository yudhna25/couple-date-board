import React from 'react';

/** Turn a 16 ? 16 bitmap into one crisp, fill-only SVG path. */
export function pixelIcon(rows: readonly string[]): React.JSX.Element {
  if (rows.length !== 16 || rows.some((row) => row.length !== 16)) {
    throw new Error('Pixel icons must be 16 rows of 16 pixels');
  }
  const runs: string[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < 16;) {
      if (row[x] !== '#') { x++; continue; }
      const start = x;
      while (x < 16 && row[x] === '#') x++;
      const width = x - start;
      runs.push(`M${start} ${y}h${width}v1h-${width}z`);
    }
  });
  return React.createElement('svg', { viewBox: '0 0 16 16', shapeRendering: 'crispEdges' },
    React.createElement('path', { d: runs.join(''), fill: 'currentColor' }));
}
