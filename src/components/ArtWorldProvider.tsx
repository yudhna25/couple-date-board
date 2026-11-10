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
    // Undefined means the page has not applied a theme yet. Preserve boot memory.
    if (artStyle === undefined) return;
    // This provider owns the active root style; cleanup must not undo it.
    document.documentElement.setAttribute('data-art-style', style);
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
