const DIRECTIONS = [
  {
    id: '01-hero-campaign', name: 'Hero Campaign',
    framing: 'premium cinematic hero campaign photography, one elegant product-related still-life scene, strong central visual anchor',
    composition: 'simple uncluttered scene, no objects in the upper-left headline-safe zone, subject weighted to the right and lower half'
  },
  {
    id: '02-editorial-split', name: 'Editorial Split',
    framing: 'high-end editorial still-life photography, sculptural objects, elegant architectural light and asymmetrical balance',
    composition: 'visual subject on the right half, left half is a smooth dark navy-to-charcoal studio backdrop with no objects'
  },
  {
    id: '03-product-showcase', name: 'Product Showcase',
    framing: 'luxury commercial studio still-life, tasteful stationery-like abstract props, layered depth, tactile materials and soft reflections',
    composition: 'clean central plinth or subtle tabletop, no papers, no books, no screens, no labels, no packaging, no writing'
  },
  {
    id: '04-price-campaign', name: 'Price Campaign',
    framing: 'minimal luxury studio campaign photograph, large smooth matte deep-navy architectural backdrop, one single abstract sculptural form on the far right, soft controlled spotlight, no retail props',
    composition: 'reserve the complete left 58 percent as a perfectly plain uninterrupted dark navy-to-charcoal gradient with absolutely no objects; place one simple abstract sculptural form only in the far-right third; keep the upper quarter clean; no text-like patterns, no small details'
  },
  {
    id: '05-aspirational-story', name: 'Aspirational Story',
    framing: 'premium serene architectural still-life photograph, warm morning sunlight passing across a smooth cream plaster wall, a single elegant curved stone or ceramic sculpture, subtle soft shadows, editorial luxury art direction',
    composition: 'no workspace, no desk, no furniture, no people, no stationery, no paper, no books, no screens, no labels, no signs; keep the left half and lower-left quadrant completely empty and low-detail; place the single sculpture only in the far-right upper quadrant'
  }
];

function createPrompts(intel) {
  const prompts = DIRECTIONS.map(d => ({
    id: d.id,
    name: d.name,
    prompt: [
      'Photorealistic premium advertising background photograph only.',
      `Creative context: ${intel.scene}.`,
      `Creative direction: ${d.framing}.`,
      `Composition: ${d.composition}.`,
      'IMPORTANT: absolutely no text of any kind: no letters, no words, no numbers, no typography, no handwriting, no symbols, no logos, no watermarks, no labels, no signage, no UI, no interface, no book covers, no printed pages, no paper documents, no screens, no keyboards with visible legends.',
      'Do not depict any readable or pseudo-readable marks, glyphs, writing-like patterns or decorative lettering.',
      'Do not invent the digital product or its pages. Product screenshot and all copy are added later by software.',
      'Use only clean photographic materials, abstract props, architecture, light and shadow.',
      'Premium commercial photography, realistic lens, natural texture, soft golden-hour light, controlled highlights, restrained navy, emerald, warm cream and subtle champagne palette.',
      'Tasteful, minimal, uncluttered, refined, high-end art direction.',
      'Portrait 4:5 composition, background image only.'
    ].join(' ')
  }));

  return prompts;
}
module.exports = { createPrompts };
