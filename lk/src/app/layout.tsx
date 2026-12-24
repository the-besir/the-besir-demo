import type { Metadata, Viewport } from 'next';
import '@lk/ui/styles/tb-tokens.css';
import '@lk/ui/styles/tb.css';
import '@lk/ui/styles/tb-krea.css';
import '@lk/ui/styles/tb-login.css';
import '@lk/ui/styles/lk.css';
import '@lk/ui/styles/lk-office.css';
import '@lk/ui/styles/lk-chat.css';
import '@lk/ui/styles/lk-team.css';
import '@lk/ui/styles/lk-board.css';
import '@lk/ui/styles/lk-home.css';
import '@lk/ui/styles/lk-projx.css';
import '@lk/ui/styles/lk-spend.css';

export const metadata: Metadata = {
  title: '엘케이빌더 콘솔',
  robots: { index: false, follow: false },
  manifest: '/lk/manifest.json',
  icons: { icon: '/lk/icon-192.png', apple: '/lk/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-theme="light" data-tb="n" data-mood="krea" suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
