import type { Metadata } from 'next';
import AiWebsitesPage from '@/components/ai-websites/AiWebsitesPage';
import { AI_WEBSITES_EN } from '@/lib/aiWebsites/content';
import { publicMembershipConfig } from '@/lib/memberships/plans';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: AI_WEBSITES_EN.metadataTitle,
  description: AI_WEBSITES_EN.metadataDescription,
  alternates: {
    canonical: AI_WEBSITES_EN.path,
    languages: {
      en: AI_WEBSITES_EN.path,
      es: AI_WEBSITES_EN.alternatePath,
    },
  },
  openGraph: {
    title: AI_WEBSITES_EN.metadataTitle,
    description: AI_WEBSITES_EN.metadataDescription,
    url: AI_WEBSITES_EN.path,
    type: 'website',
    locale: 'en_US',
  },
};

export default function AiWebsitesEnglishPage() {
  return <AiWebsitesPage copy={AI_WEBSITES_EN} membership={publicMembershipConfig()} />;
}
