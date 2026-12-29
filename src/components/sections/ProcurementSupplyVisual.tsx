import { ClipboardList, FlaskConical, HardHat, Landmark, Package } from 'lucide-react';

const LINES = [
  { label: 'Laboratory & clinical consumables', Icon: FlaskConical },
  { label: 'Cleanroom & controlled environments', Icon: HardHat },
  { label: 'Diagnostic & screening supplies', Icon: Package },
  { label: 'Commercial & institutional operations', Icon: Landmark },
  { label: 'Custom multi-item sourcing', Icon: ClipboardList },
];

/** Decorative procurement panel for the hero. No product photography. */
export default function ProcurementSupplyVisual() {
  return (
    <div className="glass-depth rounded-2xl border border-white/10 bg-bg-secondary/75 p-6 backdrop-blur-xl tablet:p-8">
      <p className="text-label-sm font-body font-semibold uppercase tracking-[0.18em] text-accent-primary">Supply programs</p>
      <p className="mt-3 text-h4 font-heading font-bold text-neutral-white">Quoted to your specification</p>
      <p className="mt-3 text-body-sm font-body leading-6 text-neutral-light-gray">
        Single orders, multi-item supply lists, and recurring replenishment for businesses, labs, clinics, and institutions.
      </p>
      <ul className="mt-6 flex flex-col gap-3">
        {LINES.map(({ label, Icon }) => (
          <li key={label} className="flex items-center gap-3 rounded-lg border border-white/10 bg-bg-primary/60 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <Icon size={18} className="shrink-0 text-accent-primary" aria-hidden="true" />
            <span className="text-body-sm font-body text-neutral-white">{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
