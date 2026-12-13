import Hero from '@/components/sections/Hero';
import FeaturedHats from '@/components/sections/FeaturedHats';
import BrandStory from '@/components/sections/BrandStory';
import NewsletterSignup from '@/components/sections/NewsletterSignup';

// Premium Tech Noir launch homepage — hero, the three-piece collection,
// brand story, newsletter. Deliberately not sourcing copy from
// getSiteContent()/the admin Website Content module here: that content
// (and the admin dashboard that edits it) is still refurbished-electronics
// specific and out of scope for this pass — see the PR/commit notes.
export default function HomePage() {
  return (
    <div className="relative isolate overflow-hidden">
      <Hero
        headline="Future-facing headwear."
        subheadline="Three statement pieces, each produced in limited numbers. Engineered materials, editorial restraint, nothing extra."
        ctaLabel="Explore the collection"
        ctaHref="#collection"
      />
      <FeaturedHats />
      <BrandStory />
      <NewsletterSignup
        headline="Be first to know"
        subheadline="New pieces are announced here before anywhere else, in limited numbers, never reissued. No spam, ever."
      />
    </div>
  );
}
