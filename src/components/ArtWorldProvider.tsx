'use client';

import React, { createContext, useContext, useEffect } from 'react';
import { getArtWorld, resolveArtStyle } from '@/lib/art-worlds';
import type { ArtStyle } from '@/types/domain';

const ArtWorldContext = createContext<ArtStyle>('illustration');

export interface ArtWorldProviderProps {
  artStyle?: ArtStyle;
  children: React.ReactNode;
}

/** One root provider; explicit component overrides are for previews, without another root. */
export function ArtWorldProvider({ artStyle, children }: ArtWorldProviderProps) {
  const style = resolveArtStyle(artStyle);
  useEffect(() => {
    if (artStyle === undefined) return;
    const root = document.documentElement;
    const previous = root.getAttribute('data-art-style');
    root.setAttribute('data-art-style', style);
    return () => {
      if (previous === null) root.removeAttribute('data-art-style');
      else root.setAttribute('data-art-style', previous);
    };
  }, [artStyle, style]);
  return <ArtWorldContext.Provider value={style}>{children}</ArtWorldContext.Provider>;
}

export function useArtStyle(explicit?: ArtStyle): ArtStyle {
  const current = useContext(ArtWorldContext);
  return resolveArtStyle(explicit === undefined ? current : explicit);
}

export function useArtWorld(explicit?: ArtStyle) {
  return getArtWorld(useArtStyle(explicit));
}
