import { cn, spacing } from '@/design';
import Fade from '@/components/animations/Fade';

export default function BrandStory() {
  return (
    <section className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px] py-24 tablet:py-28 desktop:py-32')}>
      <div className="grid gap-12 desktop:grid-cols-[0.9fr_1.1fr] desktop:gap-20">
        <Fade variant="right">
          <p className="text-label-sm font-body font-semibold uppercase tracking-[0.24em] text-accent-primary">
            Premium Tech Noir
          </p>
          <h2 className="mt-4 text-[clamp(2.25rem,4.5vw,3.75rem)] font-heading font-bold leading-[1.05] text-neutral-white">
            Built for the hours between day and night.
          </h2>
        </Fade>

        <Fade variant="left" className="flex flex-col gap-6">
          <p className="text-body-lg font-body leading-8 text-neutral-silver">
            Premium Tech Noir exists at the edge of two worlds — the precision of engineered materials and the
            restraint of an editorial eye. Every piece starts from the same question: what does luxury headwear
            look like when it refuses to shout?
          </p>
          <p className="text-body-lg font-body leading-8 text-neutral-silver">
            The answer is matte black, brushed chrome, and the quietest possible use of color. No seasonal
            drops that chase a trend, no decoration without reason. Three pieces, each one finished by hand,
            each one made in limited numbers and never reissued.
          </p>
          <p className="text-body-lg font-body leading-8 text-neutral-silver">
            This is not streetwear with a markup, and it is not fashion performing minimalism. It is a small
            collection, built slowly, for people who already know what they&apos;re looking for.
          </p>
        </Fade>
      </div>
    </section>
  );
}
