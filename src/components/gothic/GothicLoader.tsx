import React from 'react';
import { roseInner } from './Rose';
import { thornPath, wave } from './thorns';

const vine = wave([10, 34], [270, 34], 6, 1.5);
const path = thornPath(vine, { steps: 70, every: 7, len: 5 });

export function GothicLoader() {
  return (
    <div className="gothic-loader" role="status" aria-live="polite">
      <svg viewBox="0 0 280 60" aria-hidden="true" focusable="false">
        <path className="gothic-loader-vine" d={path} pathLength={1} />
        {[0.22, 0.5, 0.78].map((t) => {
          const [x, y] = vine(t);
          return <g key={t} transform={`translate(${x} ${y - 12}) scale(.62)`}>
            <g className="rose" data-state="bud" dangerouslySetInnerHTML={{ __html: roseInner(false) }} />
          </g>;
        })}
      </svg>
      <small>Đang mở sách…</small>
    </div>
  );
}
