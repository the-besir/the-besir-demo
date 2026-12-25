import type { Metadata, Viewport } from 'next';
import { ToastProvider } from '@lite/ui';
import { ThemeWatch } from '@/components/theme-watch';
import { THEME_BOOT } from '@/lib/theme';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://the-besir-demo.vercel.app'),
  title: '더비서 라이트',
  openGraph: { siteName: '더비서 라이트', locale: 'ko_KR', type: 'website' },
  twitter: { card: 'summary_large_image' },
  description: '네이버 · 인스타 · 스레드 리뷰와 댓글, 더비서가 답하고 사장님은 확인만',
  appleWebApp: { capable: true, title: '더비서 라이트', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>
        <ThemeWatch />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
