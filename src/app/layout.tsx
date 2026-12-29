import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';
import { SITE_URL } from '@/lib/site';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-space-grotesk',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Premium TechNoir — Government & Commercial Procurement',
  description:
    'Premium TechNoir LLC in Hialeah, Florida is a multi-category government and commercial procurement and supply partner for laboratory, safety, industrial, agency, and commercial equipment programs.',
  openGraph: { siteName: 'Premium TechNoir', type: 'website', locale: 'en_US' },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${inter.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        {/* QA fix (D-06): without JavaScript the entrance/scroll reveals never run, so the
            server-rendered inline "opacity:0" they leave behind would hide content. */}
        <noscript>
          <style>{`[style*="opacity:0"],[style*="opacity: 0"]{opacity:1!important;transform:none!important;filter:none!important;clip-path:none!important}`}</style>
        </noscript>
        {children}
        {/* VisitorTracker (first-party analytics + consent) lives in the storefront layout so it never
            runs on /admin. Vercel Web Analytics only works when hosted on Vercel; on Cloudflare its
            script 404s, so it renders only there (same guard as git-github.com-your-org-your-repo). */}
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  );
}
