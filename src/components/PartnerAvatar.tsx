'use client';

import React from 'react';
import { COUPLE_ART } from '@/components/CoupleArt';
import { PartnerProfile } from '@/types/domain';

interface PartnerAvatarProps {
  partner: Pick<PartnerProfile, 'id' | 'displayName' | 'avatarUrl' | 'gender'>;
  size?: number;
  className?: string;
}

/**
 * The person's own photo when they uploaded one; otherwise the mascot for their gender;
 * otherwise their initial. One component so every place shows the same face.
 */
export const PartnerAvatar = React.forwardRef<HTMLSpanElement, PartnerAvatarProps>(function PartnerAvatar(
  { partner, size = 40, className },
  ref
) {
  const photo = partner.avatarUrl && partner.avatarUrl.startsWith('data:image/') ? partner.avatarUrl : '';
  const mascot = partner.gender === 'female' ? COUPLE_ART.girlFace.src : partner.gender === 'male' ? COUPLE_ART.boyFace.src : '';
  const src = photo || mascot;
  return (
    <span
      ref={ref}
      className={`avatar ${partner.id === 'partner_b' ? 'is-b' : ''} ${photo ? 'is-photo' : ''} ${className || ''}`}
      style={{ width: size, height: size, fontSize: size * 0.5 }}
      aria-hidden="true"
    >
      {src ? (
        <img src={src} alt="" width={size} height={size} draggable={false} />
      ) : (
        <span className="avatar-initial">{partner.displayName.trim().charAt(0).toUpperCase() || '?'}</span>
      )}
    </span>
  );
});
