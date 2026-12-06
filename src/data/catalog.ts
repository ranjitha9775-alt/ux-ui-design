export type SectionId =
  | 'home'
  | 'products'
  | 'wishlist'
  | 'social'
  | 'gift'
  | 'cart';

export type ProductCategory =
  | 'Glass & Crystal'
  | 'Machined Metal'
  | 'Collector Editions';

export type ProductPropType =
  | 'umbrella'
  | 'invisible-umbrella'
  | 'pocket-sunset'
  | 'portable-puddle'
  | 'bottle'
  | 'bag'
  | 'seashell'
  | 'orb'
  | 'pendulum'
  | 'cube'
  | 'prism'
  | 'vault'
  | 'vessel';

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  material: string;
  dimensions: string;
  weight: string;
  price: number;
  image: string;
  description: string;
  tag?: string;
  isGiftFeatured?: boolean;
  interactionProp: ProductPropType;
  assistantMessage: string;
}

export interface SocialReview {
  id: string;
  author: string;
  role: string;
  location: string;
  rating: number;
  quote: string;
  productId: string;
  date: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  giftWrap?: boolean;
  engravingNote?: string;
}

export const PRODUCTS: Product[] = [
  {
    id: 'nacre-seashell',
    name: 'Nacre Pearl Seashell',
    subtitle: 'Iridescent Porcelain Shell & Luminous Pearl',
    category: 'Collector Editions',
    material: 'Glazed Nacre Porcelain & Freshwater Pearl',
    dimensions: '145 × 130 × 105 mm',
    weight: '0.95 kg',
    price: 2499,
    image: '/src/assets/images/product_nacre_seashell_1796417461159.jpg',
    description:
      'Delicately scalloped iridescent porcelain shell cradling a softly glowing golden-cream pearl inside—designed to open gently and calm any room.',
    tag: 'Interactive 3D',
    isGiftFeatured: true,
    interactionProp: 'seashell',
    assistantMessage:
      'Look closely—there is a glowing pearl inside! Open the full-screen 3D Seashell experience to reveal it.',
  },
  {
    id: 'pocket-sunset',
    name: 'Pocket Sunset',
    subtitle: 'Hermetic Brass Locket & Eternal Golden Horizon',
    category: 'Collector Editions',
    material: 'Turned C360 Brass & Amber-Tinted Crystal',
    dimensions: '78 × 78 × 32 mm',
    weight: '0.36 kg',
    price: 2799,
    image: '/src/assets/images/product_pocket_sunset_1796418055334.jpg',
    description:
      'A pocket-sized brushed brass chronicle housing a permanently calibrated 6:14 PM amber-rose horizon—engineered so dusk arrives strictly on your schedule.',
    tag: 'Interactive 3D',
    isGiftFeatured: true,
    interactionProp: 'pocket-sunset',
    assistantMessage:
      'Inspect the glowing amber horizon inside the Pocket Sunset capsule in 3D.',
  },
  {
    id: 'portable-puddle',
    name: 'Portable Puddle',
    subtitle: 'Knurled Obsidian Tray & Rippling Mirror Pool',
    category: 'Machined Metal',
    material: 'Anodized Aluminum, Brass & Optical Resin',
    dimensions: '165 × 165 × 42 mm',
    weight: '1.25 kg',
    price: 1899,
    image: '/src/assets/images/product_portable_puddle_1796418056427.jpg',
    description:
      'Carry serene post-rain reflections into arid rooms: a knurled obsidian and brushed gold basin sealed over tranquil cyan-silver ripples.',
    tag: 'Interactive 3D',
    isGiftFeatured: true,
    interactionProp: 'portable-puddle',
    assistantMessage:
      'Trigger concentric ripples across the Portable Puddle inside its dedicated 3D showcase.',
  },
  {
    id: 'solstice-umbrella',
    name: 'Solstice Silk Umbrella',
    subtitle: 'Compact Matte Silk Canopy & Brass Handle',
    category: 'Collector Editions',
    material: 'Japanese Woven Silk & Brushed Brass',
    dimensions: '260 × 58 × 58 mm (Folded)',
    weight: '0.42 kg',
    price: 1699,
    image: '/src/assets/images/product_solstice_umbrella_1796417459645.jpg',
    description:
      'A pocket-sized ceremonial parasol crafted from tightly woven obsidian silk and knurled champagne brass ribs—effortlessly theatrical even under clear studio ceilings.',
    tag: 'Interactive 3D',
    isGiftFeatured: true,
    interactionProp: 'umbrella',
    assistantMessage:
      'Tap to step inside the 3D showcase and watch the Solstice Umbrella unfurl in studio light!',
  },
  {
    id: 'lumen-bottle',
    name: 'Lumen Crystal Bottle',
    subtitle: 'Refractive Borosilicate Carafe & Gold Cap',
    category: 'Glass & Crystal',
    material: 'Heavy Borosilicate Glass & Solid Brass',
    dimensions: '92 × 92 × 235 mm',
    weight: '0.78 kg',
    price: 1299,
    image: '/src/assets/images/product_lumen_bottle_1796417460204.jpg',
    description:
      'Fluted optical-grade crystal carafe crowned with a precision-turned brushed gold cap, engineered to cast tranquil cyan water caustics across any table.',
    tag: 'Interactive 3D',
    interactionProp: 'bottle',
    assistantMessage:
      'Ooh, the Lumen Crystal Bottle! Step into its full-screen 3D view to inspect the glass refraction.',
  },
  {
    id: 'nocturne-bag',
    name: 'Nocturne Atelier Bag',
    subtitle: 'Structured Mini Calfskin & Faceted Brass Clasp',
    category: 'Collector Editions',
    material: 'Full-Grain Matte Calfskin & Brushed Brass',
    dimensions: '185 × 145 × 80 mm',
    weight: '0.54 kg',
    price: 2999,
    image: '/src/assets/images/product_nocturne_bag_1796417460666.jpg',
    description:
      'Architectural miniature handbag sculpted from structured obsidian calfskin with a solid bevelled champagne-gold clasp—perfectly sized to carry nothing urgent.',
    tag: 'Interactive 3D',
    isGiftFeatured: true,
    interactionProp: 'bag',
    assistantMessage:
      'Chic choice! Let me guide you into the Nocturne Bag’s 360° 3D showcase to test the brass clasp.',
  },
  {
    id: 'invisible-umbrella',
    name: 'Invisible Umbrella',
    subtitle: 'Transparent Optical Canopy & Spun Brass Frame',
    category: 'Glass & Crystal',
    material: 'Hand-Blown Optical Quartz & Brushed Brass',
    dimensions: '280 × 64 × 64 mm (Closed)',
    weight: '0.68 kg',
    price: 2199,
    image: '/src/assets/images/product_invisible_umbrella_1796418054607.jpg',
    description:
      'An ethereal clear optical-glass canopy supported by slender brushed champagne-brass ribs—keeping light unobstructed while making storm clouds feel distinctly sculptural.',
    tag: 'Interactive 3D',
    isGiftFeatured: true,
    interactionProp: 'invisible-umbrella',
    assistantMessage:
      'Open the full-screen 3D studio to watch the Invisible Umbrella canopy expand into pure optical glass.',
  },
];

export const INITIAL_REVIEWS: SocialReview[] = [
  {
    id: 'rev-1',
    author: 'Elena Rostova',
    role: 'Principal Architect',
    location: 'Zurich',
    rating: 5,
    quote:
      'Every guest who sees the Invisible Umbrella standing by our glass entryway pauses to touch the brass ribs just to be sure it is real.',
    productId: 'invisible-umbrella',
    date: 'November 2026',
  },
  {
    id: 'rev-2',
    author: 'Marcus Vance',
    role: 'Industrial Designer',
    location: 'Tokyo',
    rating: 5,
    quote:
      'I keep the Pocket Sunset on my drafting desk during overcast afternoons. That warm amber horizon changes the entire mood of a studio.',
    productId: 'pocket-sunset',
    date: 'November 2026',
  },
  {
    id: 'rev-3',
    author: 'Soren Lindqvist',
    role: 'Creative Director',
    location: 'Copenhagen',
    rating: 5,
    quote:
      'Sent the Nacre Pearl Seashell to a retiring partner who already owned every watch imaginable. Easily the most memorable gift we have ever commissioned.',
    productId: 'nacre-seashell',
    date: 'October 2026',
  },
  {
    id: 'rev-4',
    author: 'Camille Laurent',
    role: 'Gallery Curator',
    location: 'Paris',
    rating: 5,
    quote:
      'The Portable Puddle captures skylight across its cyan concentric ripples so calmly that it feels like having a quiet courtyard inside the gallery.',
    productId: 'portable-puddle',
    date: 'October 2026',
  },
];

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
