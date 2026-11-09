'use client';

import React, { useState } from 'react';
import { CoupleArt } from '@/components/CoupleArt';
import { useArtStyle } from '@/components/ArtWorldProvider';
import type { ArtStyle, PartnerProfile } from '@/types/domain';

interface PartnerAvatarProps {
  partner: Pick<PartnerProfile, 'id' | 'displayName' | 'avatarUrl' | 'gender'>;
  size?: number;
  className?: string;
  artStyle?: ArtStyle;
}

/**
 * The person's own photo when they uploaded one; otherwise the mascot for their gender;
 * otherwise their initial. One component so every place shows the same face.
 */
export const PartnerAvatar = React.forwardRef<HTMLSpanElement, PartnerAvatarProps>(function PartnerAvatar(
  { partner, size = 40, className, artStyle },
  ref
) {
  const photo = partner.avatarUrl && partner.avatarUrl.startsWith('data:image/') ? partner.avatarUrl : '';
  const world = useArtStyle(artStyle);
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const hasPhoto = Boolean(photo && failedPhoto !== photo);
  const mascot = partner.gender === 'female' ? 'girlFace' : partner.gender === 'male' ? 'boyFace' : undefined;
  return (
    <span
      ref={ref}
      className={`avatar ${partner.id === 'partner_b' ? 'is-b' : ''} ${hasPhoto ? 'is-photo' : ''} ${className || ''}`}
      style={{ width: size, height: size, fontSize: size * 0.5 }}
      aria-hidden="true"
    >
      {hasPhoto ? (
        <img src={photo} alt="" width={size} height={size} draggable={false} decoding="async" onError={() => setFailedPhoto(photo)} />
      ) : mascot ? (
        <CoupleArt art={mascot} artStyle={world} decorative width={size} height={size} />
      ) : (
        <span className="avatar-initial">{partner.displayName.trim().charAt(0).toUpperCase() || '?'}</span>
      )}
    </span>
  );
});
