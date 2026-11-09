import type { Metadata } from 'next';
import './globals.css';
import '@/styles/fonts.css';
import '@/styles/art-worlds.css';
import '@/styles/couple-details.css';
import '@/styles/notifications.css';
import '@/styles/intro.css';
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
    <html lang="vi" data-theme-mode="auto">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700&family=Fredoka:wght@600;700&family=Manrope:wght@400;600;700;800&family=Patrick+Hand&family=Plus+Jakarta+Sans:wght@500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
