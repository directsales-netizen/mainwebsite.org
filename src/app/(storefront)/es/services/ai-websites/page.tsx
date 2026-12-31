import type { Metadata } from 'next';
import AiWebsitesPage from '@/components/ai-websites/AiWebsitesPage';
import { AI_WEBSITES_ES } from '@/lib/aiWebsites/content';
import { publicMembershipConfig } from '@/lib/memberships/plans';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: AI_WEBSITES_ES.metadataTitle,
  description: AI_WEBSITES_ES.metadataDescription,
  alternates: {
    canonical: AI_WEBSITES_ES.path,
    languages: {
      en: AI_WEBSITES_ES.alternatePath,
      es: AI_WEBSITES_ES.path,
    },
  },
  openGraph: {
    title: AI_WEBSITES_ES.metadataTitle,
    description: AI_WEBSITES_ES.metadataDescription,
    url: AI_WEBSITES_ES.path,
    type: 'website',
    locale: 'es_US',
  },
};

export default function AiWebsitesSpanishPage() {
  return <AiWebsitesPage copy={AI_WEBSITES_ES} membership={publicMembershipConfig()} />;
}
