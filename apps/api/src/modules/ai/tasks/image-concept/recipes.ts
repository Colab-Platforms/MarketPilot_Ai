import type { ImageDesign } from '@marketpilot/contracts';

// A way real people make a post, written as direction rather than copied from anyone's work
// (ADR 0015). Styles and patterns are free to use; a specific design is not, so nothing here
// is a reference image.
export interface DesignRecipe {
  id: string;
  name: string;
  designs: readonly ImageDesign[];
  // Words in the business category that make this a natural fit. Empty fits any business.
  fits: readonly string[];
  // Words in the owner's request that make this a strong pick (festivals, offers, launches).
  occasions: readonly string[];
  direction: string;
}

const FOOD = ['sweet', 'mithai', 'bakery', 'cake', 'cafe', 'restaurant', 'food', 'snack', 'tea', 'coffee', 'kitchen', 'catering', 'dairy'];
const BEAUTY = ['salon', 'beauty', 'spa', 'skin', 'hair', 'cosmetic', 'makeup', 'ayurved', 'wellness', 'nail'];
const RETAIL = ['boutique', 'clothing', 'fashion', 'saree', 'jewel', 'handicraft', 'gift', 'apparel', 'footwear', 'home decor'];
const FESTIVE = ['diwali', 'holi', 'eid', 'rakhi', 'raksha', 'navratri', 'durga', 'pongal', 'onam', 'ganesh', 'christmas', 'wedding', 'festive', 'festival', 'karva'];
const OFFER = ['offer', 'sale', 'discount', 'off', 'deal', 'combo', 'free'];
const LAUNCH = ['new', 'launch', 'introducing', 'arrived', 'arrival', 'collection'];

export const DESIGN_RECIPES: readonly DesignRecipe[] = [
  {
    id: 'phone-snap',
    name: 'Phone snapshot',
    designs: ['photo', 'minimal'],
    fits: [],
    occasions: [],
    direction:
      'Looks like the owner took it on a good phone: slightly off-centre framing, natural daylight from a window, a real counter or table with a little everyday clutter at the edge, soft natural grain. No studio backdrop. If there is text, one short line on a small sticker-like label in a corner.',
  },
  {
    id: 'hands-in-action',
    name: 'Hands at work',
    designs: ['photo', 'minimal'],
    fits: [...FOOD, ...BEAUTY, 'craft', 'tailor', 'handmade', 'repair'],
    occasions: [],
    direction:
      'Close view of real hands making, packing, pouring or applying the product, caught mid-movement. Shallow depth of field, warm natural light, flour, petals, thread or tools around as fits the trade. Feels candid, as if a friend snapped it during work.',
  },

  
  {
    id: 'behind-the-counter',
    name: 'Behind the counter',
    designs: ['photo', 'minimal'],
    fits: [],
    occasions: [],
    direction:
      'The product in the real shop: on a glass counter, shelf or display tray, the shop softly out of focus behind it, warm tube and daylight mix. Feels local and lived-in, like walking into the store. Text, if any, as a small handwritten shelf card.',
  },
  {
    id: 'window-still-life',
    name: 'Window light still life',
    designs: ['photo', 'minimal'],
    fits: [],
    occasions: [],
    direction:
      'A quiet still life on linen or stone beside a window: long soft shadows, one or two simple props that belong with the product, lots of calm space. Muted natural colours. Text, if any, small and elegant in the empty space.',
  },
  {
    id: 'flat-lay-labels',
    name: 'Flat lay with hand labels',
    designs: ['designed', 'minimal'],
    fits: [...FOOD, ...BEAUTY, 'organic', 'natural'],
    occasions: [],
    direction:
      'Top-down flat lay: the product in the middle, its real ingredients or parts arranged loosely around it on a textured surface. Two or three tiny hand-lettered labels with thin pen arrows point to them. The headline is handwritten-style, small, in a corner.',
  },
  {
    id: 'handwritten-tag',
    name: 'Handwritten tag',
    designs: ['minimal', 'designed'],
    fits: [...RETAIL, ...FOOD],
    occasions: [...OFFER, ...LAUNCH],
    direction:
      'The product photographed naturally, with a kraft paper tag tied on with string, or a small card leaning against it. The headline is written on the tag in marker or ink handwriting, slightly imperfect. Nothing else printed on the image.',
  },
  {
    id: 'sticky-note',
    name: 'Sticky note',
    designs: ['minimal', 'designed'],
    fits: [],
    occasions: [...OFFER, ...LAUNCH],
    direction:
      'A real yellow or pastel sticky note stuck on or beside the product, slightly tilted, with the headline written on it in casual marker handwriting. Natural light, real surface. Playful and personal, like a note from the shop owner.',
  },
  {
    id: 'polaroid-collage',
    name: 'Polaroid collage',
    designs: ['designed', 'minimal'],
    fits: [...RETAIL, ...FOOD, ...BEAUTY, 'event', 'travel', 'studio'],
    occasions: [...LAUNCH, ...FESTIVE],
    direction:
      'Two to four instant-photo prints of the product and its moments, overlapping slightly on a wooden table or pinned to a board, a bit of washi tape. The headline handwritten on the white strip of one print. Warm, nostalgic, scrapbook feel.',
  },
  {
    id: 'magazine-cover',
    name: 'Magazine cover',
    designs: ['designed'],
    fits: [...RETAIL, ...BEAUTY],
    occasions: [...LAUNCH],
    direction:
      'Editorial magazine cover: the product large and confident, cropped so it bleeds off one edge, a big refined serif headline behind or across the top, one small line of supporting text. Rich but restrained colour, like a lifestyle magazine, not an advert.',
  },
  {
    id: 'type-poster',
    name: 'Typographic poster',
    designs: ['designed'],
    fits: [],
    occasions: [...OFFER, ...LAUNCH],
    direction:
      'A bold typographic poster: the headline set very large in a characterful typeface, filling most of the frame on a single strong colour from the brand, the product small but sharp tucked into or overlapping the letters. Graphic, confident, screen-printed feel with slight ink texture.',
  },
  {
    id: 'cut-paper',
    name: 'Cut paper craft',
    designs: ['designed'],
    fits: [...FOOD, ...RETAIL, 'kids', 'toy', 'school', 'education'],
    occasions: [...FESTIVE],
    direction:
      'The real product sits in a scene made of layered cut paper: paper shapes, hills, flowers or festive motifs with visible paper edges and soft shadows between layers. Handmade and tactile. Headline in a friendly rounded type on a paper banner.',
  },
  {
    id: 'festive-frame',
    name: 'Festive frame',
    designs: ['designed', 'minimal'],
    fits: [],
    occasions: FESTIVE,
    direction:
      'The product with the festival in real objects, not clip art: diyas, marigolds, rangoli powder, rakhi threads, gulal colours or lights arranged around it on a real surface, as fits the occasion named in the request. Warm glow. Headline in elegant type with a hint of gold.',
  },
  {
    id: 'gift-unboxing',
    name: 'Gift unboxing',
    designs: ['designed', 'photo', 'minimal'],
    fits: [...FOOD, ...RETAIL, ...BEAUTY],
    occasions: [...FESTIVE, 'gift', 'hamper', 'box'],
    direction:
      'A box being opened by hands: lid half off, tissue paper, ribbon loose, the product revealed inside. Shot slightly from above on a bed or table. Feels like a customer\'s unboxing moment. Headline small on a gift card inside the box.',
  },
  {
    id: 'chalkboard-menu',
    name: 'Chalkboard menu',
    designs: ['designed', 'minimal'],
    fits: [...FOOD, 'juice', 'chaat', 'dhaba'],
    occasions: [...OFFER, 'menu', 'special', 'today'],
    direction:
      'A small real chalkboard or slate on the counter with the headline in chalk handwriting, smudges and all, the product in front of it in sharp focus. Café or shop setting behind, softly blurred.',
  },
  {
    id: 'receipt-print',
    name: 'Receipt print',
    designs: ['designed', 'minimal'],
    fits: [...RETAIL, ...FOOD],
    occasions: OFFER,
    direction:
      'A long curled paper receipt lying beside the product, the offer printed on it in thermal-printer monospace type, slightly faded at the edges. Real table, natural light. Witty and specific, never a generic sale banner.',
  },
  {
    id: 'stamp-offer',
    name: 'Rubber stamp offer',
    designs: ['designed'],
    fits: [...RETAIL, ...FOOD],
    occasions: OFFER,
    direction:
      'The product on kraft paper or a paper bag with the offer pressed on as a slightly uneven rubber-stamp impression in one ink colour, a little off-register. Simple, crafty and honest. The headline is the stamp.',
  },
  {
    id: 'colour-block-split',
    name: 'Colour block split',
    designs: ['designed', 'minimal'],
    fits: [...RETAIL, ...BEAUTY],
    occasions: [...LAUNCH],
    direction:
      'The frame split unevenly into two flat brand-colour areas, the product sitting across the seam with a real shadow on both. The headline small and precise in one area. Modern and graphic, like a design studio post.',
  },
  {
    id: 'before-after',
    name: 'Before and after',
    designs: ['designed', 'minimal'],
    fits: [...BEAUTY, 'clean', 'repair', 'laundry', 'tailor', 'fitness', 'interior', 'pest'],
    occasions: ['before', 'after', 'result', 'transformation'],
    direction:
      'Two real-looking photos side by side or one torn-paper reveal: the same scene before and after the product or service, with small handwritten "before" and "after" labels. Honest, not exaggerated: no medical or guaranteed claims.',
  },
  {
    id: 'customer-note',
    name: 'Customer note',
    designs: ['designed', 'minimal'],
    fits: [],
    occasions: ['review', 'testimonial', 'thank', 'customer', 'feedback'],
    direction:
      'A short customer message shown as a handwritten thank-you card or a printed note pinned beside the product, a little worn. The headline is the quote. Warm and personal. Never invent a customer\'s name or a quote the owner did not give: if none was given, the note says only the headline.',
  },
  {
    id: 'macro-texture',
    name: 'Close-up texture',
    designs: ['photo', 'minimal'],
    fits: [...FOOD, ...BEAUTY, 'fabric', 'textile', 'saree', 'jewel', 'leather', 'wood'],
    occasions: [],
    direction:
      'Extreme close-up of the product\'s texture: crumbs, gloss, weave, grain, sparkle or cream, filling the frame with a sliver of the whole product visible. Directional light that reveals the surface. Sensory and tactile.',
  },
  {
    id: 'lifestyle-moment',
    name: 'Everyday moment',
    designs: ['photo', 'minimal', 'designed'],
    fits: [],
    occasions: [],
    direction:
      'The product in a real everyday Indian moment: a chai break, getting ready in the morning, a family table, a festive evening at home. A person partly in frame, natural and unposed. Feels like a customer\'s own photo.',
  },
  {
    id: 'process-steps',
    name: 'Three steps',
    designs: ['designed'],
    fits: [...FOOD, ...BEAUTY, 'service', 'clinic', 'class'],
    occasions: ['how', 'steps', 'guide', 'tip', 'use'],
    direction:
      'Three small real photos in a row or loose grid, each a step of using or making the product, numbered 1, 2, 3 in hand-drawn circles. Short captions under each in simple type. Feels like a helpful post from the owner.',
  },
  {
    id: 'shelf-lineup',
    name: 'Shelf line-up',
    designs: ['designed', 'photo', 'minimal'],
    fits: [...RETAIL, ...BEAUTY, ...FOOD],
    occasions: [...LAUNCH, 'range', 'variants', 'flavours', 'collection'],
    direction:
      'The product and its variants lined up on a simple shelf or step, evenly spaced but not perfectly, each with its own shadow. Clean background in a brand colour. The headline small along the shelf edge, like a label.',
  },
  {
    id: 'newspaper-ad',
    name: 'Vintage print ad',
    designs: ['designed'],
    fits: [...FOOD, ...RETAIL, 'heritage', 'since'],
    occasions: [...OFFER, 'since', 'years', 'anniversary', 'heritage', 'legacy'],
    direction:
      'Styled like an old Indian newspaper or matchbox advertisement: off-white paper texture, one or two ink colours, a retro illustrated border, the real product photographed into it. Headline in a vintage display type. Nostalgic and charming.',
  },
];

export const recipeById = (id: string): DesignRecipe | undefined => DESIGN_RECIPES.find((r) => r.id === id);
