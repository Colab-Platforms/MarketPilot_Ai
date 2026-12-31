import type { ImageDesign, OfferingKind } from '@marketpilot/contracts';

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
  // Set when the direction only works for one: a physical object cannot be shown for a service.
  // `brand` directions are for posts about the business itself, and are the only ones those get.
  only?: OfferingKind | 'brand';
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
    only: 'product',
    name: 'Behind the counter',
    designs: ['photo', 'minimal'],
    fits: [],
    occasions: [],
    direction:
      'The product in the real shop: on a glass counter, shelf or display tray, the shop softly out of focus behind it, warm tube and daylight mix. Feels local and lived-in, like walking into the store. Text, if any, as a small handwritten shelf card.',
  },
  {
    id: 'window-still-life',
    only: 'product',
    name: 'Window light still life',
    designs: ['photo', 'minimal'],
    fits: [],
    occasions: [],
    direction:
      'A quiet still life on linen or stone beside a window: long soft shadows, one or two simple props that belong with the product, lots of calm space. Muted natural colours. Text, if any, small and elegant in the empty space.',
  },
  {
    id: 'flat-lay-labels',
    only: 'product',
    name: 'Flat lay with hand labels',
    designs: ['designed', 'minimal'],
    fits: [...FOOD, ...BEAUTY, 'organic', 'natural'],
    occasions: [],
    direction:
      'Top-down flat lay: the product in the middle, its real ingredients or parts arranged loosely around it on a textured surface. Two or three tiny hand-lettered labels with thin pen arrows point to them. The headline is handwritten-style, small, in a corner.',
  },
  {
    id: 'handwritten-tag',
    only: 'product',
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
    only: 'product',
    name: 'Polaroid collage',
    designs: ['designed', 'minimal'],
    fits: [...RETAIL, ...FOOD, ...BEAUTY, 'event', 'travel', 'studio'],
    occasions: [...LAUNCH, ...FESTIVE],
    direction:
      'Two to four instant-photo prints of the product and its moments, overlapping slightly on a wooden table or pinned to a board, a bit of washi tape. The headline handwritten on the white strip of one print. Warm, nostalgic, scrapbook feel.',
  },
  {
    id: 'magazine-cover',
    only: 'product',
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
    only: 'product',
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
    only: 'product',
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
    only: 'product',
    name: 'Receipt print',
    designs: ['designed', 'minimal'],
    fits: [...RETAIL, ...FOOD],
    occasions: OFFER,
    direction:
      'A long curled paper receipt lying beside the product, the offer printed on it in thermal-printer monospace type, slightly faded at the edges. Real table, natural light. Witty and specific, never a generic sale banner.',
  },
  {
    id: 'stamp-offer',
    only: 'product',
    name: 'Rubber stamp offer',
    designs: ['designed'],
    fits: [...RETAIL, ...FOOD],
    occasions: OFFER,
    direction:
      'The product on kraft paper or a paper bag with the offer pressed on as a slightly uneven rubber-stamp impression in one ink colour, a little off-register. Simple, crafty and honest. The headline is the stamp.',
  },
  {
    id: 'colour-block-split',
    only: 'product',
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
    only: 'product',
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
    only: 'product',
    name: 'Shelf line-up',
    designs: ['designed', 'photo', 'minimal'],
    fits: [...RETAIL, ...BEAUTY, ...FOOD],
    occasions: [...LAUNCH, 'range', 'variants', 'flavours', 'collection'],
    direction:
      'The product and its variants lined up on a simple shelf or step, evenly spaced but not perfectly, each with its own shadow. Clean background in a brand colour. The headline small along the shelf edge, like a label.',
  },
  {
    id: 'newspaper-ad',
    only: 'product',
    name: 'Vintage print ad',
    designs: ['designed'],
    fits: [...FOOD, ...RETAIL, 'heritage', 'since'],
    occasions: [...OFFER, 'since', 'years', 'anniversary', 'heritage', 'legacy'],
    direction:
      'Styled like an old Indian newspaper or matchbox advertisement: off-white paper texture, one or two ink colours, a retro illustrated border, the real product photographed into it. Headline in a vintage display type. Nostalgic and charming.',
  },
  {
    id: 'service-in-progress',
    name: 'Service in progress',
    designs: ['photo', 'minimal', 'designed'],
    fits: [],
    occasions: [],
    only: 'service',
    direction:
      'A real moment of the service being given: the person doing the work and the customer seen from behind or over the shoulder, hands and tools in focus, the actual workplace softly behind. Natural light, candid, unposed. Text, if any, small in a calm corner.',
  },
  {
    id: 'ready-for-you',
    name: 'Ready for you',
    designs: ['photo', 'minimal', 'designed'],
    fits: [],
    occasions: [...OFFER, ...LAUNCH, 'book', 'booking', 'appointment', 'visit'],
    only: 'service',
    direction:
      'The place just before a customer arrives: the empty chair, desk, mat or table set up neatly with the tools of the trade, warm inviting light. No people. Text, if any, as a small card or sign resting naturally in the scene.',
  },
  {
    id: 'good-to-know',
    name: 'Good to know',
    designs: ['designed'],
    fits: [],
    occasions: ['how', 'tip', 'tips', 'guide', 'know', 'question', 'myth'],
    only: 'service',
    direction:
      'A helpful advice post: one real object from the trade photographed large on a plain brand-colour surface, with the headline set clearly beside it like a note from an expert. Calm and informative, plenty of space.',
  },
  {
    id: 'brand-moment',
    only: 'brand',
    name: 'Everyday moment with us',
    designs: ['photo', 'minimal', 'designed'],
    fits: [],
    occasions: [],
    direction:
      'A real everyday Indian moment connected to what the business does or why customers come to it: a morning routine, a family table, a street corner, a festive evening. People partly in frame, natural and unposed. Any text is short, in a calm part of the picture.',
  },
  {
    id: 'brand-people',
    only: 'brand',
    name: 'The people behind it',
    designs: ['photo', 'minimal', 'designed'],
    fits: [],
    occasions: ['team', 'founder', 'story', 'meet', 'behind'],
    direction:
      'The owner or staff at their real work, seen from behind, from the side or by their hands, mid-task and not posing for the camera. Honest workplace detail, warm natural light. A headline, if any, like a caption in a family album.',
  },
  {
    id: 'brand-place',
    only: 'brand',
    name: 'Our place',
    designs: ['photo', 'minimal', 'designed'],
    fits: [],
    occasions: ['visit', 'open', 'store', 'shop', 'location'],
    direction:
      'The shop, studio or neighbourhood as a regular customer would see it: the doorway, the counter, the signboard light, the street outside. Quiet, real and specific to this kind of business. Any text small and settled into the scene.',
  },
  {
    id: 'brand-craft',
    only: 'brand',
    name: 'Craft in detail',
    designs: ['photo', 'minimal', 'designed'],
    fits: [],
    occasions: ['how', 'process', 'quality', 'made'],
    direction:
      'An extreme close view of one tool, material or gesture of the trade, directional light showing its texture, the rest falling away softly. It stands for the care behind the work. A small elegant line of text in the empty space, if any.',
  },
  {
    id: 'brand-occasion',
    only: 'brand',
    name: 'Occasion from our corner',
    designs: ['photo', 'minimal', 'designed'],
    fits: [],
    occasions: FESTIVE,
    direction:
      "The occasion named in the request told through real objects and light in the business's own setting: diyas, flowers, rangoli, colours or lamps as fits, not clip art. Warm and generous, with room for a greeting.",
  },
  {
    id: 'brand-detail',
    only: 'brand',
    name: 'One telling object',
    designs: ['photo', 'minimal', 'designed'],
    fits: [],
    occasions: ['tip', 'tips', 'know', 'question', 'myth'],
    direction:
      'One ordinary object that captures the idea of the post, photographed large on a real surface or plain brand-colour ground with a long soft shadow. Witty and clear. The headline set beside it with plenty of space.',
  },
  {
    id: 'brand-note',
    only: 'brand',
    name: 'Note from us',
    designs: ['minimal', 'designed'],
    fits: [],
    occasions: ['thank', 'thanks', 'message', 'promise', 'why'],
    direction:
      'A handwritten or typed note on real paper pinned, taped or propped in the workplace, carrying the headline as if the owner wrote it to customers. Slightly imperfect, personal, lit by a window. No invented quotes or names.',
  },
  {
    id: 'brand-type',
    only: 'brand',
    name: 'Statement poster',
    designs: ['designed', 'minimal'],
    fits: [],
    occasions: ['value', 'belief', 'announcement', 'new', 'celebrating'],
    direction:
      'The headline set very large in a characterful typeface on one strong brand colour, with a single small photographed or hand-drawn element tucked into the letters. Graphic, confident, screen-printed feel with slight ink texture.',
  },
];

export const recipeById = (id: string): DesignRecipe | undefined => DESIGN_RECIPES.find((r) => r.id === id);
