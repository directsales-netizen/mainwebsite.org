/**
 * Materials/fit/sizing/care copy for the Premium Tech Noir hats collection —
 * kept separate from the shared Product type (src/types/product.ts) rather
 * than bolted onto it, since nothing else in the catalog needs these fields
 * and the refurbished-electronics side of the type (grade, battery-health
 * wording, etc.) has no equivalent here. Keyed by slug, consumed only by
 * the hats branch of the product detail page and the collection cards.
 */
export interface HatDetail {
  slug: string;
  shortDescription: string;
  story: string;
  materials: string[];
  fit: string;
  sizing: string;
  care: string[];
  /** HatPortrait color variant — see src/components/hats/HatPortrait.tsx. */
  portrait: 'obsidian' | 'chrome' | 'nocturne';
}

export const HAT_DETAILS: Record<string, HatDetail> = {
  'the-obsidian-signal': {
    slug: 'the-obsidian-signal',
    shortDescription: 'Matte black, brushed-chrome emblem. The quiet one.',
    story:
      'The first piece in the collection, and the one every other design answers to. A single brushed-chrome line interrupts an otherwise unbroken matte black crown — a signal, not a statement, meant to be read only up close.',
    materials: ['Brushed cotton-twill shell, enzyme-washed for a soft, non-reflective matte finish', 'Underbrim in matte black cotton', 'Solid brushed-chrome emblem, hand-set'],
    fit: 'A structured mid-profile crown with a pre-curved brim. Runs true to size.',
    sizing: 'One size, adjustable strap-back (fits most, roughly 56–61cm head circumference).',
    care: ['Spot clean only, cold water', 'Do not machine wash or tumble dry', 'Store brim-up to hold its curve'],
    portrait: 'obsidian',
  },
  'the-chrome-frequency': {
    slug: 'the-chrome-frequency',
    shortDescription: 'Graphite base, polished chrome strip. Louder, still restrained.',
    story:
      'Where the Obsidian Signal whispers, this one carries a tone. A polished chrome strip runs the length of the crown, catching light the matte shell refuses — the collection\'s most direct piece, still built on the same quiet foundation.',
    materials: ['Heavyweight cotton-twill shell in graphite', 'Polished chrome strip, bonded and hand-finished', 'Moisture-wicking cotton sweatband'],
    fit: 'A slightly higher crown than the Obsidian Signal, structured front panels, pre-curved brim.',
    sizing: 'One size, adjustable strap-back (fits most, roughly 56–61cm head circumference).',
    care: ['Spot clean only, cold water', 'Wipe the chrome strip with a dry microfiber cloth — avoid abrasive cleaners', 'Store brim-up to hold its curve'],
    portrait: 'chrome',
  },
  'the-nocturne-series': {
    slug: 'the-nocturne-series',
    shortDescription: 'Deep graphite-blue, tonal emblem. The closing piece.',
    story:
      'The collection\'s last word. A graphite shell shifts toward blue under direct light — the only piece with any color at all, and even then, only when it wants to be seen. The emblem is tonal, nearly invisible by design.',
    materials: ['Cotton-twill shell, garment-dyed for a graphite-to-blue tonal shift', 'Tonal emblem, debossed rather than printed', 'Underbrim in matching tonal cotton'],
    fit: 'A low, rounded crown with a flatter brim than the rest of the collection.',
    sizing: 'One size, adjustable strap-back (fits most, roughly 56–61cm head circumference).',
    care: ['Spot clean only, cold water', 'Do not machine wash or tumble dry', 'Store flat to preserve the brim shape'],
    portrait: 'nocturne',
  },
};

export function getHatDetail(slug: string): HatDetail | null {
  return HAT_DETAILS[slug] ?? null;
}
