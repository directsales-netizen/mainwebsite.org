import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import VisitorTracker from '@/components/VisitorTracker';
import './globals.css';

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
  title: 'Premium TechNoir — Premium Technology. Smarter Value. Sustainable Impact.',
  description:
    'Shop professionally tested, responsibly sourced refurbished MacBooks, iPhones, iPads, and more — backed by honest grading and a 30-day warranty.',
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
        <VisitorTracker />
        <Analytics />
      </body>
    </html>
  );
}
