import Link from 'next/link';
import { Check } from 'lucide-react';
import {
  COMPANY_CITY,
  COMPANY_EMAIL,
  COMPANY_LEGAL_NAME,
  COMPANY_PHONE_TEL,
} from '@/lib/procurement/company';
import { absoluteUrl } from '@/lib/site';
import { aiWebsitePackageById, planRequestHref } from '@/lib/aiWebsites/packages';
import {
  invoicePlanName,
  packagesByGroup,
  type AiWebsitesCopy,
  type PackageCopy,
} from '@/lib/aiWebsites/content';
import { accessibility, buttonVariants, cn, spacing } from '@/design';
import Fade from '@/components/animations/Fade';
import GlassCard from '@/components/animations/GlassCard';
import JsonLd, { breadcrumbJsonLd } from '@/components/seo/JsonLd';
import DocumentLang from '@/components/ai-websites/DocumentLang';

function PackageCard({
  item,
  copy,
}: {
  item: PackageCopy;
  copy: AiWebsitesCopy;
}) {
  const catalog = aiWebsitePackageById(item.id);
  const planName = invoicePlanName(item.id);
  const href = planRequestHref(planName, copy.locale);

  return (
    <GlassCard className="flex h-full flex-col p-6 tablet:p-8">
      <p className="text-label-sm font-body font-semibold uppercase tracking-[0.16em] text-accent-primary">{item.name}</p>
      <p className="mt-3 text-h3 font-heading font-bold text-neutral-white">{item.priceLabel}</p>
      <p className="mt-2 text-body-sm font-body text-neutral-silver">{item.meta}</p>
      <ul className="mt-5 flex flex-col gap-2">
        {item.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-body-sm font-body text-neutral-light-gray">
            <Check size={16} className="mt-0.5 shrink-0 text-accent-primary" aria-hidden="true" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      <Link
        href={href}
        className={cn(
          buttonVariants.primary,
          spacing.buttonPadding,
          accessibility.focusRing,
          'mt-auto inline-flex min-h-11 items-center justify-center self-stretch text-body-md tablet:self-start'
        )}
      >
        {copy.requestCta}
        <span className="sr-only">
          {' '}
          — {item.name} {catalog ? `(${catalog.priceUsd} USD)` : ''}
        </span>
      </Link>
    </GlassCard>
  );
}

export default function AiWebsitesPage({ copy }: { copy: AiWebsitesCopy }) {
  const aiPackages = packagesByGroup(copy, 'ai');
  const websitePackages = packagesByGroup(copy, 'website');
  const bundles = packagesByGroup(copy, 'bundle');

  return (
    <>
      <DocumentLang lang={copy.htmlLang} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: copy.locale === 'es' ? 'Inicio' : 'Home', url: absoluteUrl('/') },
          { name: copy.title, url: absoluteUrl(copy.path) },
        ])}
      />

      <section className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}>
        <Fade variant="up">
          <div className="flex flex-col gap-4 tablet:flex-row tablet:items-start tablet:justify-between">
            <div>
              <p className="text-label-sm font-body font-semibold uppercase text-accent-primary">{copy.eyebrow}</p>
              <h1 className="mt-3 max-w-3xl text-h1 font-heading font-bold text-neutral-white">{copy.title}</h1>
            </div>
            <Link
              href={copy.languageSwitchHref}
              hrefLang={copy.locale === 'es' ? 'en' : 'es'}
              className={cn(
                buttonVariants.ghost,
                spacing.buttonPadding,
                accessibility.focusRing,
                'inline-flex min-h-11 items-center justify-center self-start text-body-sm'
              )}
            >
              {copy.languageSwitchLabel}
            </Link>
          </div>
          <p className="mt-4 max-w-3xl text-body-lg font-body text-neutral-light-gray">{copy.intro}</p>
          <p className="mt-4 text-body-sm font-body text-neutral-silver">
            {COMPANY_LEGAL_NAME} · {COMPANY_CITY} ·{' '}
            <a href={`tel:${COMPANY_PHONE_TEL}`} className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary hover:underline')}>
              786-984-2420
            </a>
            {' · '}
            <a href={`mailto:${COMPANY_EMAIL}`} className={cn(accessibility.focusRing, 'rounded-sm text-accent-primary hover:underline')}>
              {COMPANY_EMAIL}
            </a>
          </p>
        </Fade>
      </section>

      <section aria-labelledby="ai-setup-heading" className={cn(spacing.containerPadding, 'mx-auto max-w-[1440px]')}>
        <h2 id="ai-setup-heading" className="text-h2 font-heading font-bold text-neutral-white">
          {copy.aiHeading}
        </h2>
        <ul className="mt-8 grid grid-cols-1 gap-4 desktop:grid-cols-3">
          {aiPackages.map((item, index) => (
            <li key={item.id}>
              <Fade variant="up" transition={{ delay: index * 0.06 }} className="h-full">
                <PackageCard item={item} copy={copy} />
              </Fade>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="starter-websites-heading" className={cn(spacing.containerPadding, 'mx-auto mt-16 max-w-[1440px]')}>
        <h2 id="starter-websites-heading" className="text-h2 font-heading font-bold text-neutral-white">
          {copy.websitesHeading}
        </h2>
        <p className="mt-4 max-w-3xl text-body-lg font-body text-neutral-light-gray">{copy.websitesIntro}</p>
        <GlassCard className="mt-6 p-6 tablet:p-8">
          <h3 className="text-h5 font-heading font-semibold text-neutral-white">{copy.websitesIncludeHeading}</h3>
          <ul className="mt-4 flex flex-col gap-2">
            {copy.websitesInclude.map((item) => (
              <li key={item} className="flex items-start gap-2 text-body-sm font-body text-neutral-light-gray">
                <Check size={16} className="mt-0.5 shrink-0 text-accent-primary" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </GlassCard>
        <ul className="mt-8 grid grid-cols-1 gap-4 desktop:grid-cols-3">
          {websitePackages.map((item, index) => (
            <li key={item.id}>
              <Fade variant="up" transition={{ delay: index * 0.06 }} className="h-full">
                <PackageCard item={item} copy={copy} />
              </Fade>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="bundles-heading" className={cn(spacing.containerPadding, 'mx-auto mt-16 max-w-[1440px]')}>
        <h2 id="bundles-heading" className="text-h2 font-heading font-bold text-neutral-white">
          {copy.bundlesHeading}
        </h2>
        <p className="mt-4 max-w-3xl text-body-lg font-body text-neutral-light-gray">{copy.bundlesIntro}</p>
        <ul className="mt-8 grid grid-cols-1 gap-4 desktop:grid-cols-3">
          {bundles.map((item, index) => (
            <li key={item.id}>
              <Fade variant="up" transition={{ delay: index * 0.06 }} className="h-full">
                <PackageCard item={item} copy={copy} />
              </Fade>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="how-to-order-heading" className={cn(spacing.containerPadding, 'mx-auto mt-16 max-w-[1440px]')}>
        <GlassCard className="p-6 tablet:p-10">
          <h2 id="how-to-order-heading" className="text-h3 font-heading font-bold text-neutral-white">
            {copy.orderHeading}
          </h2>
          <ol className="mt-5 list-decimal space-y-3 pl-5 text-body-md font-body text-neutral-light-gray">
            {copy.orderSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </GlassCard>
      </section>

      <section
        aria-labelledby="good-to-know-heading"
        className={cn(spacing.containerPadding, spacing.sectionMargin, 'mx-auto max-w-[1440px]')}
      >
        <h2 id="good-to-know-heading" className="text-h3 font-heading font-bold text-neutral-white">
          {copy.goodToKnowHeading}
        </h2>
        <ul className="mt-5 flex max-w-3xl flex-col gap-3">
          {copy.goodToKnow.map((item) => (
            <li key={item} className="text-body-md font-body text-neutral-light-gray">
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-body-sm font-body text-neutral-silver">
          {copy.contactHeading} · {COMPANY_CITY} · 786-984-2420 · {COMPANY_EMAIL}
        </p>
      </section>
    </>
  );
}
