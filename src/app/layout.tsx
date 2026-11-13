import type { Metadata } from 'next';
import { fontVariableClasses } from './fonts';
import { bootIntro } from '@/lib/intro-memory';
import { ART_STYLES } from '@/lib/art-worlds';
import './globals.css';
import '@/styles/fonts.css';
import '@/styles/art-worlds.css';
import '@/styles/couple-details.css';
import '@/styles/notifications.css';
import '@/styles/intro.css';
import '@/styles/page-ribbon.css';
import '@/styles/app-overrides.css';
import '@/worlds/skins.css';

export const metadata: Metadata = {
  title: 'Couple Date & Memory Board ✦ Bảng Hẹn Hò Đôi Mình',
  description:
    'Bảng hẹn hò tương tác vật lý, đếm ngược Lịch Bí mật, thử thách ngẫu nhiên và nhật ký kỷ niệm dành riêng cho 2 người.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Our Date Board', statusBarStyle: 'default' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-180.png' },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" data-theme-mode="auto" className={fontVariableClasses} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: `try{(${bootIntro.toString()})(document.documentElement,localStorage.getItem('cdb-intro'),${JSON.stringify(ART_STYLES)});try{if(sessionStorage.getItem('cdb-preloader-seen')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.setAttribute('data-intro-skip','1')}catch(e){}if(localStorage.getItem('cdb-readable-body')==='1')document.documentElement.setAttribute('data-readable-body','1')}catch(e){}` }} /></head>
      <body>{children}</body>
    </html>
  );
}
