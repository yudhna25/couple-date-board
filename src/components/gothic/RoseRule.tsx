'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Rose } from './Rose';
import { reducedMotion } from './motion';

export function observeRoseRule(
  el: Element,
  onDrawn: (drawn: boolean) => void,
  opts?: {
    reduced?: boolean;
    IntersectionObserverCtor?: typeof IntersectionObserver;
  },
): () => void {
  const isReduced = opts?.reduced ?? reducedMotion();
  const IOCtor = opts?.IntersectionObserverCtor ?? (typeof IntersectionObserver !== 'undefined' ? IntersectionObserver : undefined);
  if (isReduced || !IOCtor) {
    onDrawn(true);
    return () => {};
  }
  let done = false;
  const observer = new IOCtor(
    (entries) => {
      if (done) return;
      if (entries.some((entry) => entry.isIntersecting)) {
        done = true;
        onDrawn(true);
        observer.disconnect();
      }
    },
    { threshold: 0.1 },
  );
  observer.observe(el);
  return () => observer.disconnect();
}

export function RoseRule({
  className,
  as = 'div',
}: {
  className: 'gothic-sheet-rule' | 'gothic-letter-rule';
  as?: 'div' | 'span';
}) {
  const ref = useRef<HTMLDivElement & HTMLSpanElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return observeRoseRule(el, setDrawn);
  }, []);

  const Tag = as;
  return (
    <Tag ref={ref} className={className} data-rule-drawn={drawn ? 'true' : 'false'} aria-hidden="true">
      <Rose state="open" stem={false} />
    </Tag>
  );
}
