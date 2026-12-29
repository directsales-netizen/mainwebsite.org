import { ClipboardList, FlaskConical, HardHat, Landmark, Package } from 'lucide-react';

const LINES = [
  { label: 'Laboratory & diagnostic', Icon: FlaskConical },
  { label: 'Safety & deployment', Icon: HardHat },
  { label: 'Industrial & facility', Icon: Package },
  { label: 'Agency supply programs', Icon: Landmark },
  { label: 'Written quotes & RFQs', Icon: ClipboardList },
];

/** Decorative procurement panel for the hero. No product photography. */
export default function ProcurementSupplyVisual() {
  return (
    <div className="rounded-2xl border border-accent-primary/20 bg-bg-secondary/70 p-6 shadow-[0_18px_60px_rgba(0,0,0,0.32)] backdrop-blur-xl tablet:p-8">
      <p className="text-label-sm font-body font-semibold uppercase tracking-[0.18em] text-accent-primary">Supply programs</p>
      <p className="mt-3 text-h4 font-heading font-bold text-neutral-white">Quoted to your specification</p>
      <p className="mt-3 text-body-sm font-body leading-6 text-neutral-light-gray">
        Single orders, multi-item supply lists, and recurring replenishment for government and commercial buyers.
      </p>
      <ul className="mt-6 flex flex-col gap-3">
        {LINES.map(({ label, Icon }) => (
          <li key={label} className="flex items-center gap-3 rounded-lg border border-neutral-titanium/15 bg-bg-primary/50 px-4 py-3">
            <Icon size={18} className="shrink-0 text-accent-primary" aria-hidden="true" />
            <span className="text-body-sm font-body text-neutral-white">{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
