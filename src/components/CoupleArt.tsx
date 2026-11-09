'use client';

import React, { useState } from 'react';
import { ILLUSTRATION_ART, resolveArtAsset } from '@/lib/art-worlds';
import type { ArtKey } from '@/lib/art-worlds';
import { useArtStyle } from '@/components/ArtWorldProvider';
import type { ArtStyle } from '@/types/domain';

/** Minthư & Jue illustrations, generated with Figma AI and cut out to transparent WebP in /public/chars. */
export const COUPLE_ART = ILLUSTRATION_ART;

export type CoupleArtKey = ArtKey;

interface CoupleArtProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> {
  art: CoupleArtKey;
  /** Selector thumbnails can preview another world without changing the root. */
  artStyle?: ArtStyle;
  /** Decorative placements pass true so screen readers skip them. */
  decorative?: boolean;
}

export const CoupleArt = React.forwardRef<HTMLImageElement, CoupleArtProps>(function CoupleArt(
  { art, artStyle, decorative, className, style, onError, ...rest },
  ref
) {
  const world = useArtStyle(artStyle);
  const asset = resolveArtAsset(world, art);
  const [failedSrc, setFailedSrc] = useState<string>();
  const a = failedSrc === asset.src ? resolveArtAsset('illustration', art) : asset;
  return (
    <img
      ref={ref}
      src={a.src}
      width={a.w}
      height={a.h}
      alt={decorative ? '' : a.alt}
      aria-hidden={decorative ? true : undefined}
      draggable={false}
      decoding="async"
      {...rest}
      className={`couple-art ${className || ''}`}
      data-art-style={world}
      style={{ objectFit: 'contain', imageRendering: world === 'pixel' ? 'pixelated' : 'auto', ...style }}
      onError={(event) => {
        if (a.src === asset.src) setFailedSrc(asset.src);
        onError?.(event);
      }}
    />
  );
});
