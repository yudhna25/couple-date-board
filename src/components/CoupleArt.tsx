import React from 'react';

/** Minthư & Jue illustrations, generated with Figma AI and cut out to transparent WebP in /public/chars. */
export const COUPLE_ART = {
  hug: { src: '/chars/hug.webp', w: 760, h: 618, alt: 'Minthư và Jue ôm nhau bay lơ lửng' },
  love: { src: '/chars/love.webp', w: 760, h: 822, alt: 'Minthư và Jue cùng tạo hình trái tim' },
  shy: { src: '/chars/shy.webp', w: 760, h: 940, alt: 'Minthư và Jue ngại ngùng đỏ mặt' },
  sulk: { src: '/chars/sulk.webp', w: 760, h: 726, alt: 'Minthư và Jue giận dỗi quay lưng nhưng vẫn móc ngón út' },
  selfie: { src: '/chars/selfie.webp', w: 760, h: 782, alt: 'Minthư và Jue chụp ảnh selfie' },
  cheers: { src: '/chars/cheers.webp', w: 760, h: 644, alt: 'Minthư và Jue cụng ly trà sữa và cocktail' },
  adventure: { src: '/chars/adventure.webp', w: 760, h: 492, alt: 'Minthư và Jue nắm tay chạy đi khám phá' },
  girl: { src: '/chars/girl.webp', w: 560, h: 844, alt: 'Cô gái vẫy tay chào' },
  boy: { src: '/chars/boy.webp', w: 560, h: 818, alt: 'Chàng trai vẫy tay chào' },
  girlFace: { src: '/chars/girl-face.webp', w: 320, h: 320, alt: 'Chân dung cô gái' },
  boyFace: { src: '/chars/boy-face.webp', w: 320, h: 320, alt: 'Chân dung chàng trai' },
} as const;

export type CoupleArtKey = keyof typeof COUPLE_ART;

interface CoupleArtProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> {
  art: CoupleArtKey;
  /** Decorative placements pass true so screen readers skip them. */
  decorative?: boolean;
}

export const CoupleArt = React.forwardRef<HTMLImageElement, CoupleArtProps>(function CoupleArt(
  { art, decorative, ...rest },
  ref
) {
  const a = COUPLE_ART[art];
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
    />
  );
});
