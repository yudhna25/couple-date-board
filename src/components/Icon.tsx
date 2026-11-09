'use client';

import React from 'react';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { WORLD_UI, type IconName } from '@/worlds/ui';

export interface IconProps {
  name: IconName;
  size?: number;
  /** Accessible name; without it the icon is decorative (aria-hidden). */
  label?: string;
  /** Overrides the icon set's stroke weight, to keep a call site's original look. */
  strokeWidth?: number;
}

/** The active world's icon, falling back to Illustration's. */
export function Icon({ name, size = 18, label, strokeWidth }: IconProps) {
  const style = useArtStyle();
  const draw = WORLD_UI[style]?.icons?.[name] ?? WORLD_UI.illustration.icons![name]!;
  return React.cloneElement(draw() as React.ReactElement<React.SVGProps<SVGSVGElement>>, {
    width: size,
    height: size,
    className: 'ui-icon',
    ...(strokeWidth === undefined ? {} : { strokeWidth }),
    ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }),
  });
}
