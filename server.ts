import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';

type CardId = 'champagne-gold' | 'electric-blue' | 'royal-purple';
type SocialPlatform = 'Instagram' | 'WhatsApp' | 'Facebook' | 'X' | 'YouTube';
type TeamId = 'team-aurum' | 'team-nebula' | 'team-eclipse';
type TierId = 'bronze' | 'silver' | 'gold' | 'diamond';

interface ClaimRecord {
  visitorId: string;
  campaignId: string;
  cardId: CardId;
  discountPercent: number;
  revealed: boolean;
  appliedToCart: boolean;
  selectedAt: string;
  revealedAt?: string;
  appliedAt?: string;
  expiresAt: string;
}

interface SocialSubmission {
  id: string;
  memberId: string;
  platform: SocialPlatform;
  productId: string;
  postUrl: string;
  caption: string;
  status: 'pending_verification' | 'approved' | 'rejected';
  verifiedViews: number;
  pointsAwarded: number;
  verificationNote: string;
  submittedAt: string;
}

interface SocialTransaction {
  id: string;
  pointsDelta: number;
  type: 'earn' | 'redeem';
  title: string;
  detail: string;
  voucherCode?: string;
  createdAt: string;
}

interface SocialMember {
  memberId: string;
  visitorId: string;
  displayName: string;
  handle: string;
  referralCode: string;
  referredByCode: string | null;
  teamId: TeamId;
  points: number;
  lifetimeEarned: number;
  referralClicks: number;
  clickMilestonesAwarded: number;
  uniqueClickVisitors: string[];
  successfulReferrals: number;
  referredMemberVisitors: string[];
  referredPurchases: number;
  verifiedEngagement: number;
  lastChallengeDate: string | null;
  lastMysteryBonusAt: string | null;
  joinedAt: string;
  submissions: SocialSubmission[];
  transactions: SocialTransaction[];
}

interface VisitorAttribution {
  referralCode: string;
  referrerMemberId: string;
  recordedAt: string;
}

interface SocialStarStore {
  membersByVisitor: Record<string, SocialMember>;
  visitorByReferralCode: Record<string, string>;
  visitorByHandle: Record<string, string>;
  submittedUrls: Record<string, string>;
  attributions: Record<string, VisitorAttribution>;
  creditedOrders: Record<string, string>;
  teamLivePoints: Record<TeamId, number>;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Campaign configuration & expiry
const CAMPAIGN_ID = 'uoc-mystery-gift-2026';
const CAMPAIGN_EXPIRES_AT =
  process.env.OFFER_CAMPAIGN_EXPIRES_AT || '2026-12-31T23:59:59.000Z';

// Configurable Social Star reward rules
const SOCIAL_POINT_RULES = {
  postApproved: 20,
  verifiedViews100: 10,
  referralClicks10: 20,
  verifiedNewMember: 30,
  referredPurchase: 100,
  dailyChallenge: 15,
};

const MEMBERSHIP_TIERS: Array<{
  id: TierId;
  name: string;
  minPoints: number;
  maxPoints: number | null;
  accentColor: string;
  tagline: string;
  benefits: string[];
}> = [
  {
    id: 'bronze',
    name: 'Bronze Star',
    minPoints: 0,
    maxPoints: 499,
    accentColor: '#cd7f32',
    tagline: 'Founding Ambassador Circle',
    benefits: [
      'Unique personal referral link & click attribution',
      'Access to Daily Social Challenges & Mystery Drops',
      'Bronze Star 3D badge & Team Star competition entry',
    ],
  },
  {
    id: 'silver',
    name: 'Silver Star',
    minPoints: 500,
    maxPoints: 1499,
    accentColor: '#e2e8f0',
    tagline: 'Curated Horizon Patron',
    benefits: [
      'Everything in Bronze Star',
      'Unlock ₹500 Credit & early drops on limited editions',
      'Priority review queue for verified social posts',
    ],
  },
  {
    id: 'gold',
    name: 'Gold Star',
    minPoints: 1500,
    maxPoints: 4999,
    accentColor: '#edd5a5',
    tagline: 'Atelier Inner Sanctum',
    benefits: [
      'Everything in Silver Star',
      'Eligible for 15% Ambassador Privilege & luxury packaging',
      'Featured contender badge on community spotlights',
    ],
  },
  {
    id: 'diamond',
    name: 'Diamond Star',
    minPoints: 5000,
    maxPoints: null,
    accentColor: '#a855f7',
    tagline: 'Sovereign Celestial Collector',
    benefits: [
      'Everything in Gold Star',
      'Private Collector Vault previews & mystery edition upgrades',
      'Bespoke concierge invitations for global gallery salons',
    ],
  },
];

const REWARD_CATALOG = [
  {
    id: 'credit-25',
    title: '₹500 Atelier Credit Pass',
    description: 'Redeemable voucher toward any unexpected object in the gallery.',
    cost: 100,
    minTier: 'bronze' as TierId,
  },
  {
    id: 'privilege-15',
    title: '15% Ambassador Privilege',
    description: 'Single-order collector code for signature editions.',
    cost: 250,
    minTier: 'bronze' as TierId,
  },
  {
    id: 'mystery-upgrade',
    title: 'Complimentary Velvet Presentation',
    description: 'Bespoke ceremonial presentation sleeve on your next order.',
    cost: 500,
    minTier: 'silver' as TierId,
  },
  {
    id: 'vault-access',
    title: 'Private Vault Preview Key',
    description: '48-hour early reservation token for archival object releases.',
    cost: 1200,
    minTier: 'gold' as TierId,
  },
];

const TEAMS: Array<{
  id: TeamId;
  name: string;
  motto: string;
  demoBasePoints: number;
  accent: string;
}> = [
  {
    id: 'team-aurum',
    name: 'House Aurum',
    motto: 'Sculpted light, molten gold, timeless poise.',
    demoBasePoints: 18420,
    accent: '#edd5a5',
  },
  {
    id: 'team-nebula',
    name: 'House Nebula',
    motto: 'Deep violet refraction and nocturnal wonder.',
    demoBasePoints: 17910,
    accent: '#c084fc',
  },
  {
    id: 'team-eclipse',
    name: 'House Eclipse',
    motto: 'Pure obsidian contrast with electric brilliance.',
    demoBasePoints: 16850,
    accent: '#a78bfa',
  },
];

const DEMO_LEADERBOARD = [
  {
    rank: 1,
    handle: '@aurelia.vane',
    displayName: 'Aurelia Vane',
    teamName: 'House Aurum',
    tier: 'Diamond Star',
    points: 6420,
    weeklyDelta: '+640 this week',
    isDemoData: true,
  },
  {
    rank: 2,
    handle: '@kenji.atelier',
    displayName: 'Kenji Takahashi',
    teamName: 'House Nebula',
    tier: 'Diamond Star',
    points: 5380,
    weeklyDelta: '+490 this week',
    isDemoData: true,
  },
  {
    rank: 3,
    handle: '@celeste.noir',
    displayName: 'Celeste Moreau',
    teamName: 'House Aurum',
    tier: 'Gold Star',
    points: 3890,
    weeklyDelta: '+410 this week',
    isDemoData: true,
  },
  {
    rank: 4,
    handle: '@niko.prisma',
    displayName: 'Niko Lind',
    teamName: 'House Eclipse',
    tier: 'Gold Star',
    points: 2640,
    weeklyDelta: '+290 this week',
    isDemoData: true,
  },
  {
    rank: 5,
    handle: '@maya.horizon',
    displayName: 'Maya Solis',
    teamName: 'House Nebula',
    tier: 'Silver Star',
    points: 1180,
    weeklyDelta: '+185 this week',
    isDemoData: true,
  },
];

const DEMO_STAR_OF_THE_MONTH = {
  handle: '@aurelia.vane',
  displayName: 'Aurelia Vane',
  city: 'Milan',
  tier: 'Diamond Star',
  highlightProductId: 'pocket-sunset',
  quote:
    'Filmed the Pocket Sunset catching 6:14 PM window reflections across espresso glassware—twenty-two collectors discovered the archive through that single reel.',
  verifiedReferralsLabel: 'Sample Demo Spotlight: 18 referrals',
  isDemoData: true,
};

// Ephemeral fallback avoids hardcoding any secret if OFFER_SIGNING_SECRET is unset
const SIGNING_SECRET =
  process.env.OFFER_SIGNING_SECRET && process.env.OFFER_SIGNING_SECRET.length >= 16
    ? process.env.OFFER_SIGNING_SECRET
    : crypto.randomBytes(32).toString('hex');

const COOKIE_NAME = 'uoc_gift_vid';

// Authoritative server-side card -> discount mapping (never exposed before locking a card)
const CARD_REWARDS: Record<CardId, number> = {
  'champagne-gold': 10,
  'electric-blue': 15,
  'royal-purple': 25,
};

// Authoritative catalog prices (INR) for checkout validation
const CATALOG_PRICES: Record<string, number> = {
  'nacre-seashell': 2499,
  'pocket-sunset': 2799,
  'portable-puddle': 1899,
  'solstice-umbrella': 1699,
  'lumen-bottle': 1299,
  'nocturne-bag': 2999,
  'invisible-umbrella': 2199,
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CLAIMS_FILE = path.resolve(DATA_DIR, 'gift-claims.json');
const SOCIAL_STAR_FILE = path.resolve(DATA_DIR, 'social-star.json');

function loadClaims(): Record<string, ClaimRecord> {
  try {
    if (!fs.existsSync(CLAIMS_FILE)) return {};
    const raw = fs.readFileSync(CLAIMS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ClaimRecord>) : {};
  } catch {
    return {};
  }
}

function saveClaims(claims: Record<string, ClaimRecord>): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DATA_DIR, `gift-claims.${process.pid}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(claims, null, 2), 'utf8');
  fs.renameSync(tmpFile, CLAIMS_FILE);
}

function createEmptySocialStore(): SocialStarStore {
  return {
    membersByVisitor: {},
    visitorByReferralCode: {},
    visitorByHandle: {},
    submittedUrls: {},
    attributions: {},
    creditedOrders: {},
    teamLivePoints: {
      'team-aurum': 0,
      'team-nebula': 0,
      'team-eclipse': 0,
    },
  };
}

function loadSocialStore(): SocialStarStore {
  const empty = createEmptySocialStore();
  try {
    if (!fs.existsSync(SOCIAL_STAR_FILE)) return empty;
    const raw = fs.readFileSync(SOCIAL_STAR_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    return {
      ...empty,
      ...parsed,
      teamLivePoints: {
        ...empty.teamLivePoints,
        ...(parsed.teamLivePoints ?? {}),
      },
    };
  } catch {
    return empty;
  }
}

function saveSocialStore(store: SocialStarStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DATA_DIR, `social-star.${process.pid}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, SOCIAL_STAR_FILE);
}

const claimsStore: Record<string, ClaimRecord> = loadClaims();
const socialStore: SocialStarStore = loadSocialStore();

function getTierForPoints(points: number): (typeof MEMBERSHIP_TIERS)[number] {
  for (let i = MEMBERSHIP_TIERS.length - 1; i >= 0; i--) {
    if (points >= MEMBERSHIP_TIERS[i].minPoints) {
      return MEMBERSHIP_TIERS[i];
    }
  }
  return MEMBERSHIP_TIERS[0];
}

function getNextTierForPoints(points: number): (typeof MEMBERSHIP_TIERS)[number] | null {
  for (const tier of MEMBERSHIP_TIERS) {
    if (points < tier.minPoints) return tier;
  }
  return null;
}

function isValidTeamId(value: unknown): value is TeamId {
  return value === 'team-aurum' || value === 'team-nebula' || value === 'team-eclipse';
}

function isValidPlatform(value: unknown): value is SocialPlatform {
  return (
    value === 'Instagram' ||
    value === 'WhatsApp' ||
    value === 'Facebook' ||
    value === 'X' ||
    value === 'YouTube'
  );
}

function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function addMemberPoints(
  member: SocialMember,
  pointsDelta: number,
  title: string,
  detail: string
): void {
  member.points += pointsDelta;
  member.lifetimeEarned += pointsDelta;
  socialStore.teamLivePoints[member.teamId] =
    (socialStore.teamLivePoints[member.teamId] ?? 0) + pointsDelta;
  member.transactions.unshift({
    id: `tx-${crypto.randomUUID().slice(0, 8)}`,
    pointsDelta,
    type: 'earn',
    title,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (member.transactions.length > 40) {
    member.transactions = member.transactions.slice(0, 40);
  }
}

function serializeMember(member: SocialMember) {
  const tier = getTierForPoints(member.lifetimeEarned);
  const nextTier = getNextTierForPoints(member.lifetimeEarned);
  const todayUtc = getUtcDateKey();
  const mysteryCooldownMs = 24 * 60 * 60 * 1000;
  const lastMysteryMs = member.lastMysteryBonusAt
    ? Date.parse(member.lastMysteryBonusAt)
    : 0;
  const mysteryAvailableAtMs = lastMysteryMs + mysteryCooldownMs;
  const canClaimMystery = !lastMysteryMs || Date.now() >= mysteryAvailableAtMs;

  return {
    memberId: member.memberId,
    displayName: member.displayName,
    handle: member.handle,
    referralCode: member.referralCode,
    referredByCode: member.referredByCode,
    teamId: member.teamId,
    points: member.points,
    lifetimeEarned: member.lifetimeEarned,
    tier,
    nextTier,
    postsSubmitted: member.submissions.length,
    verifiedEngagement: member.verifiedEngagement,
    referralClicks: member.referralClicks,
    successfulReferrals: member.successfulReferrals,
    referredPurchases: member.referredPurchases,
    dailyChallengeCompletedToday: member.lastChallengeDate === todayUtc,
    canClaimMystery,
    nextMysteryAt: canClaimMystery ? null : new Date(mysteryAvailableAtMs).toISOString(),
    joinedAt: member.joinedAt,
    submissions: member.submissions,
    transactions: member.transactions,
  };
}

function signVisitorId(visitorId: string): string {
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(visitorId)
    .digest('hex');
  return `${visitorId}.${sig}`;
}

function verifySignedToken(token: string | undefined): string | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const visitorId = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!/^[0-9a-f-]{16,64}$/i.test(visitorId)) return null;
  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(visitorId)
    .digest('hex');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? visitorId : null;
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      const k = part.slice(0, eq).trim();
      const v = part.slice(eq + 1).trim();
      try {
        result[k] = decodeURIComponent(v);
      } catch {
        result[k] = v;
      }
    }
  }
  return result;
}

function getOrCreateVisitor(req: Request, res: Response): string {
  const cookies = parseCookies(req);
  const existing = verifySignedToken(cookies[COOKIE_NAME]);
  if (existing) return existing;

  const freshId = crypto.randomUUID();
  const signed = signVisitorId(freshId);
  const isHttps =
    req.secure || req.get('x-forwarded-proto')?.split(',')[0].trim() === 'https';

  const cookieParts = [
    `${COOKIE_NAME}=${encodeURIComponent(signed)}`,
    'Path=/',
    'Max-Age=2592000',
    'HttpOnly',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    cookieParts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', cookieParts.join('; '));
  return freshId;
}

function isCampaignExpired(): boolean {
  const expiryMs = Date.parse(CAMPAIGN_EXPIRES_AT);
  return Number.isFinite(expiryMs) && Date.now() > expiryMs;
}

function verifyPostRequestOrigin(req: Request): boolean {
  // Accept explicit custom X-Requested-With header or matching Origin/Host
  if (req.get('x-requested-with') === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.get('origin');
  const host = req.get('x-forwarded-host') || req.get('host');
  if (!origin || !host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

function isValidCardId(value: unknown): value is CardId {
  return (
    value === 'champagne-gold' ||
    value === 'electric-blue' ||
    value === 'royal-purple'
  );
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Health & Campaign Status Endpoint
  app.get('/api/gift/status', (req, res) => {
    const visitorId = getOrCreateVisitor(req, res);
    const key = `${CAMPAIGN_ID}:${visitorId}`;
    const record = claimsStore[key] ?? null;
    const expired = isCampaignExpired();

    res.json({
      campaignId: CAMPAIGN_ID,
      expiresAt: CAMPAIGN_EXPIRES_AT,
      expired,
      selection: record
        ? {
            cardId: record.cardId,
            revealed: record.revealed,
            appliedToCart: record.appliedToCart && !expired,
            // Only share the discount for the already-locked single card
            discountPercent: record.discountPercent,
            selectedAt: record.selectedAt,
            expiresAt: record.expiresAt,
          }
        : null,
    });
  });

  // Lock Single Lucky Card Choice (Enforces One Card Per Visitor Per Campaign)
  app.post('/api/gift/select', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    if (isCampaignExpired()) {
      return res.status(410).json({ error: 'This promotional campaign has expired.' });
    }

    const { cardId } = req.body ?? {};
    if (!isValidCardId(cardId)) {
      return res.status(400).json({ error: 'Invalid gift card selection.' });
    }

    const visitorId = getOrCreateVisitor(req, res);
    const key = `${CAMPAIGN_ID}:${visitorId}`;
    const existing = claimsStore[key];

    if (existing) {
      if (existing.cardId !== cardId) {
        return res.status(409).json({
          error: 'Only one lucky card may be selected per promotional campaign.',
          selection: {
            cardId: existing.cardId,
            revealed: existing.revealed,
            appliedToCart: existing.appliedToCart,
            discountPercent: existing.discountPercent,
            expiresAt: existing.expiresAt,
          },
        });
      }
      return res.json({
        selection: {
          cardId: existing.cardId,
          revealed: existing.revealed,
          appliedToCart: existing.appliedToCart,
          discountPercent: existing.discountPercent,
          expiresAt: existing.expiresAt,
        },
      });
    }

    const record: ClaimRecord = {
      visitorId,
      campaignId: CAMPAIGN_ID,
      cardId,
      discountPercent: CARD_REWARDS[cardId],
      revealed: false,
      appliedToCart: false,
      selectedAt: new Date().toISOString(),
      expiresAt: CAMPAIGN_EXPIRES_AT,
    };

    claimsStore[key] = record;
    saveClaims(claimsStore);

    return res.status(201).json({
      selection: {
        cardId: record.cardId,
        revealed: record.revealed,
        appliedToCart: record.appliedToCart,
        discountPercent: record.discountPercent,
        expiresAt: record.expiresAt,
      },
    });
  });

  // Mark Scratch Card >= 60% Scratched & Revealed
  app.post('/api/gift/reveal', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    if (isCampaignExpired()) {
      return res.status(410).json({ error: 'This promotional campaign has expired.' });
    }

    const visitorId = getOrCreateVisitor(req, res);
    const key = `${CAMPAIGN_ID}:${visitorId}`;
    const existing = claimsStore[key];

    if (!existing) {
      return res.status(400).json({ error: 'Please select a lucky card first.' });
    }

    if (!existing.revealed) {
      existing.revealed = true;
      existing.revealedAt = new Date().toISOString();
      saveClaims(claimsStore);
    }

    return res.json({
      selection: {
        cardId: existing.cardId,
        revealed: existing.revealed,
        appliedToCart: existing.appliedToCart,
        discountPercent: existing.discountPercent,
        expiresAt: existing.expiresAt,
      },
    });
  });

  // Apply Revealed Offer to Active Cart
  app.post('/api/gift/apply', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    if (isCampaignExpired()) {
      return res.status(410).json({ error: 'This offer has expired.' });
    }

    const visitorId = getOrCreateVisitor(req, res);
    const key = `${CAMPAIGN_ID}:${visitorId}`;
    const existing = claimsStore[key];

    if (!existing || !existing.revealed) {
      return res
        .status(400)
        .json({ error: 'Scratch at least 60% of your card before applying.' });
    }

    existing.appliedToCart = true;
    existing.appliedAt = existing.appliedAt ?? new Date().toISOString();
    saveClaims(claimsStore);

    return res.json({
      selection: {
        cardId: existing.cardId,
        revealed: existing.revealed,
        appliedToCart: existing.appliedToCart,
        discountPercent: existing.discountPercent,
        expiresAt: existing.expiresAt,
      },
    });
  });

  // Server-Validated Checkout Calculation
  app.post('/api/checkout', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }

    const { customerName, customerEmail, shippingAddress, items } = req.body ?? {};
    if (
      typeof customerName !== 'string' ||
      !customerName.trim() ||
      typeof customerEmail !== 'string' ||
      !customerEmail.includes('@') ||
      typeof shippingAddress !== 'string' ||
      !shippingAddress.trim() ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({ error: 'Incomplete checkout details.' });
    }

    let originalSubtotal = 0;
    for (const entry of items) {
      const productId = entry?.productId;
      const quantity = Number(entry?.quantity);
      if (
        typeof productId !== 'string' ||
        !(productId in CATALOG_PRICES) ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        quantity > 99
      ) {
        return res.status(400).json({ error: 'Invalid cart item in checkout.' });
      }
      originalSubtotal += CATALOG_PRICES[productId] * quantity;
    }

    const visitorId = getOrCreateVisitor(req, res);
    const key = `${CAMPAIGN_ID}:${visitorId}`;
    const claim = claimsStore[key];
    const expired = isCampaignExpired();

    const appliedDiscountPercent =
      claim && claim.revealed && claim.appliedToCart && !expired
        ? claim.discountPercent
        : 0;
    const discountAmount = Math.round(
      (originalSubtotal * appliedDiscountPercent) / 100
    );
    const finalTotal = Math.max(0, originalSubtotal - discountAmount);

    const orderId = `UOC-${crypto.randomInt(4000, 9999)}`;

    // Award referred purchase points (+100 pts) once per order if buyer was attributed to another ambassador
    const attribution = socialStore.attributions[visitorId];
    if (attribution && !socialStore.creditedOrders[orderId]) {
      const referrerVisitorId =
        socialStore.visitorByReferralCode[attribution.referralCode];
      const referrer = referrerVisitorId
        ? socialStore.membersByVisitor[referrerVisitorId]
        : undefined;
      if (referrer && referrer.visitorId !== visitorId) {
        socialStore.creditedOrders[orderId] = referrer.memberId;
        referrer.referredPurchases += 1;
        referrer.verifiedEngagement += 1;
        addMemberPoints(
          referrer,
          SOCIAL_POINT_RULES.referredPurchase,
          'Verified Referred Purchase',
          `Commission for referred order ${orderId}`
        );
        saveSocialStore(socialStore);
      }
    }

    return res.json({
      orderId,
      recipient: customerName.trim().slice(0, 80),
      originalSubtotal,
      discountPercent: appliedDiscountPercent,
      discountAmount,
      finalTotal,
    });
  });

  // =========================================================================
  // SOCIAL STAR AMBASSADOR PROGRAM ENDPOINTS
  // =========================================================================

  app.get('/api/social-star/state', (req, res) => {
    const visitorId = getOrCreateVisitor(req, res);
    const member = socialStore.membersByVisitor[visitorId] ?? null;
    const attribution = socialStore.attributions[visitorId] ?? null;

    res.json({
      pointRules: SOCIAL_POINT_RULES,
      tiers: MEMBERSHIP_TIERS,
      rewards: REWARD_CATALOG,
      teams: TEAMS.map((team) => ({
        ...team,
        liveMemberPoints: socialStore.teamLivePoints[team.id] ?? 0,
      })),
      demoLeaderboard: DEMO_LEADERBOARD,
      demoStarOfTheMonth: DEMO_STAR_OF_THE_MONTH,
      referredByCode: attribution?.referralCode ?? null,
      member: member ? serializeMember(member) : null,
    });
  });

  app.post('/api/social-star/track-ref', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!/^UOC-[A-Z0-9]{4,10}$/.test(rawCode)) {
      return res.status(400).json({ error: 'Invalid referral code format.' });
    }

    const visitorId = getOrCreateVisitor(req, res);
    const referrerVisitorId = socialStore.visitorByReferralCode[rawCode];
    const referrer = referrerVisitorId
      ? socialStore.membersByVisitor[referrerVisitorId]
      : undefined;

    if (!referrer) {
      return res.status(404).json({ error: 'Referral code not found.' });
    }
    if (referrer.visitorId === visitorId) {
      return res.json({ recorded: false, reason: 'self_click_ignored' });
    }

    let recorded = false;
    if (!referrer.uniqueClickVisitors.includes(visitorId)) {
      referrer.uniqueClickVisitors.push(visitorId);
      referrer.referralClicks += 1;
      recorded = true;

      if (!socialStore.attributions[visitorId]) {
        socialStore.attributions[visitorId] = {
          referralCode: rawCode,
          referrerMemberId: referrer.memberId,
          recordedAt: new Date().toISOString(),
        };
      }

      const expectedMilestones = Math.floor(referrer.referralClicks / 10);
      if (expectedMilestones > referrer.clickMilestonesAwarded) {
        referrer.clickMilestonesAwarded = expectedMilestones;
        referrer.verifiedEngagement += 10;
        addMemberPoints(
          referrer,
          SOCIAL_POINT_RULES.referralClicks10,
          '10 Verified Referral Clicks',
          `Reached ${expectedMilestones * 10} unique tracked referral visits`
        );
      }

      saveSocialStore(socialStore);
    }

    return res.json({ recorded, referralCode: rawCode });
  });

  app.post('/api/social-star/join', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }

    const visitorId = getOrCreateVisitor(req, res);
    const existing = socialStore.membersByVisitor[visitorId];
    if (existing) {
      return res.json({ member: serializeMember(existing) });
    }

    const displayNameRaw =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const handleRaw =
      typeof req.body?.handle === 'string'
        ? req.body.handle.trim().toLowerCase().replace(/^@+/, '')
        : '';
    const teamId = isValidTeamId(req.body?.teamId) ? req.body.teamId : 'team-aurum';

    if (displayNameRaw.length < 2 || displayNameRaw.length > 48) {
      return res
        .status(400)
        .json({ error: 'Please enter a display name (2 to 48 characters).' });
    }
    if (!/^[a-z0-9._]{3,24}$/.test(handleRaw)) {
      return res.status(400).json({
        error: 'Handle must be 3–24 characters using letters, numbers, dots, or underscores.',
      });
    }
    if (socialStore.visitorByHandle[handleRaw]) {
      return res.status(409).json({
        error: 'That ambassador handle is already claimed. Try another.',
      });
    }

    let referralCode = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = `UOC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      if (!socialStore.visitorByReferralCode[candidate]) {
        referralCode = candidate;
        break;
      }
    }
    if (!referralCode) {
      return res.status(500).json({ error: 'Unable to issue referral code. Please retry.' });
    }

    const bodyRef =
      typeof req.body?.referredByCode === 'string'
        ? req.body.referredByCode.trim().toUpperCase()
        : '';
    const attributedRef = socialStore.attributions[visitorId]?.referralCode ?? '';
    const effectiveRefCode = bodyRef || attributedRef || null;

    let appliedRefCode: string | null = null;
    if (effectiveRefCode && /^UOC-[A-Z0-9]{4,10}$/.test(effectiveRefCode)) {
      const referrerVisitorId = socialStore.visitorByReferralCode[effectiveRefCode];
      const referrer = referrerVisitorId
        ? socialStore.membersByVisitor[referrerVisitorId]
        : undefined;
      if (
        referrer &&
        referrer.visitorId !== visitorId &&
        !referrer.referredMemberVisitors.includes(visitorId)
      ) {
        referrer.referredMemberVisitors.push(visitorId);
        referrer.successfulReferrals += 1;
        referrer.verifiedEngagement += 1;
        addMemberPoints(
          referrer,
          SOCIAL_POINT_RULES.verifiedNewMember,
          'Verified New Member',
          `@${handleRaw} joined Social Star using your referral link`
        );
        appliedRefCode = effectiveRefCode;
      }
    }

    const member: SocialMember = {
      memberId: `star-${crypto.randomUUID().slice(0, 12)}`,
      visitorId,
      displayName: displayNameRaw,
      handle: handleRaw,
      referralCode,
      referredByCode: appliedRefCode,
      teamId,
      points: 0,
      lifetimeEarned: 0,
      referralClicks: 0,
      clickMilestonesAwarded: 0,
      uniqueClickVisitors: [],
      successfulReferrals: 0,
      referredMemberVisitors: [],
      referredPurchases: 0,
      verifiedEngagement: 0,
      lastChallengeDate: null,
      lastMysteryBonusAt: null,
      joinedAt: new Date().toISOString(),
      submissions: [],
      transactions: [
        {
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          pointsDelta: 0,
          type: 'earn',
          title: 'Joined Social Star Circle',
          detail: `Enrolled in ${TEAMS.find((t) => t.id === teamId)?.name ?? 'House Aurum'}`,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    socialStore.membersByVisitor[visitorId] = member;
    socialStore.visitorByReferralCode[referralCode] = visitorId;
    socialStore.visitorByHandle[handleRaw] = visitorId;
    saveSocialStore(socialStore);

    return res.status(201).json({ member: serializeMember(member) });
  });

  app.post('/api/social-star/submissions', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const visitorId = getOrCreateVisitor(req, res);
    const member = socialStore.membersByVisitor[visitorId];
    if (!member) {
      return res.status(401).json({ error: 'Please join Social Star before submitting posts.' });
    }

    const { platform, productId, postUrl, caption } = req.body ?? {};
    if (!isValidPlatform(platform)) {
      return res.status(400).json({ error: 'Select a valid social media platform.' });
    }
    if (typeof productId !== 'string' || !(productId in CATALOG_PRICES)) {
      return res.status(400).json({ error: 'Select a valid featured product.' });
    }
    if (typeof postUrl !== 'string' || postUrl.trim().length > 320) {
      return res.status(400).json({ error: 'Please provide a valid HTTPS post or share URL.' });
    }

    let normalizedUrl = '';
    try {
      const parsed = new URL(postUrl.trim());
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return res.status(400).json({ error: 'Post link must start with https:// or http://' });
      }
      normalizedUrl = parsed.toString();
    } catch {
      return res.status(400).json({ error: 'Please enter a complete valid URL (including https://).' });
    }

    if (socialStore.submittedUrls[normalizedUrl.toLowerCase()]) {
      return res.status(409).json({
        error: 'Duplicate link blocked: this promotional post URL has already been submitted.',
      });
    }

    const todayUtc = getUtcDateKey();
    const todayCount = member.submissions.filter((s) =>
      s.submittedAt.startsWith(todayUtc)
    ).length;
    if (todayCount >= 5) {
      return res.status(429).json({
        error: 'Daily submission cap reached (max 5 promotional URLs per day).',
      });
    }

    const cleanCaption =
      typeof caption === 'string' ? caption.trim().slice(0, 220) : '';

    const submission: SocialSubmission = {
      id: `sub-${crypto.randomUUID().slice(0, 8)}`,
      memberId: member.memberId,
      platform,
      productId,
      postUrl: normalizedUrl,
      caption: cleanCaption,
      status: 'pending_verification',
      verifiedViews: 0,
      pointsAwarded: 0,
      verificationNote:
        'Pending independent curator verification. Third-party social metrics are never auto-verified without platform API proof.',
      submittedAt: new Date().toISOString(),
    };

    socialStore.submittedUrls[normalizedUrl.toLowerCase()] = member.memberId;
    member.submissions.unshift(submission);
    saveSocialStore(socialStore);

    return res.status(201).json({
      submission,
      member: serializeMember(member),
    });
  });

  app.post('/api/social-star/challenge', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const visitorId = getOrCreateVisitor(req, res);
    const member = socialStore.membersByVisitor[visitorId];
    if (!member) {
      return res.status(401).json({ error: 'Join Social Star to participate in daily challenges.' });
    }

    const todayUtc = getUtcDateKey();
    if (member.lastChallengeDate === todayUtc) {
      return res.status(409).json({
        error: 'Today’s Daily Social Challenge has already been completed.',
      });
    }

    member.lastChallengeDate = todayUtc;
    member.verifiedEngagement += 1;
    addMemberPoints(
      member,
      SOCIAL_POINT_RULES.dailyChallenge,
      'Daily Social Challenge Completed',
      `Completed ambassador studio brief for ${todayUtc}`
    );
    saveSocialStore(socialStore);

    return res.json({
      awardedPoints: SOCIAL_POINT_RULES.dailyChallenge,
      member: serializeMember(member),
    });
  });

  app.post('/api/social-star/mystery-bonus', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const visitorId = getOrCreateVisitor(req, res);
    const member = socialStore.membersByVisitor[visitorId];
    if (!member) {
      return res.status(401).json({ error: 'Join Social Star to unlock your Mystery Bonus.' });
    }

    const cooldownMs = 24 * 60 * 60 * 1000;
    const lastMs = member.lastMysteryBonusAt ? Date.parse(member.lastMysteryBonusAt) : 0;
    if (lastMs && Date.now() < lastMs + cooldownMs) {
      return res.status(409).json({
        error: 'Mystery Bonus already claimed today. Return after cooldown.',
      });
    }

    const bonusPool = [10, 15, 20, 25, 40];
    const awardedPoints = bonusPool[crypto.randomInt(0, bonusPool.length)];
    member.lastMysteryBonusAt = new Date().toISOString();
    addMemberPoints(
      member,
      awardedPoints,
      'Social Star Mystery Bonus',
      `Unlocked celestial vault drop (+${awardedPoints} pts)`
    );
    saveSocialStore(socialStore);

    return res.json({
      awardedPoints,
      member: serializeMember(member),
    });
  });

  app.post('/api/social-star/team', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const visitorId = getOrCreateVisitor(req, res);
    const member = socialStore.membersByVisitor[visitorId];
    if (!member) {
      return res.status(401).json({ error: 'Join Social Star to select a Team Star house.' });
    }

    const { teamId } = req.body ?? {};
    if (!isValidTeamId(teamId)) {
      return res.status(400).json({ error: 'Invalid team house.' });
    }

    member.teamId = teamId;
    saveSocialStore(socialStore);

    return res.json({
      member: serializeMember(member),
      teams: TEAMS.map((team) => ({
        ...team,
        liveMemberPoints: socialStore.teamLivePoints[team.id] ?? 0,
      })),
    });
  });

  app.post('/api/social-star/redeem', (req, res) => {
    if (!verifyPostRequestOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const visitorId = getOrCreateVisitor(req, res);
    const member = socialStore.membersByVisitor[visitorId];
    if (!member) {
      return res.status(401).json({ error: 'Join Social Star to redeem rewards.' });
    }

    const rewardId = typeof req.body?.rewardId === 'string' ? req.body.rewardId : '';
    const reward = REWARD_CATALOG.find((item) => item.id === rewardId);
    if (!reward) {
      return res.status(400).json({ error: 'Selected reward is not available.' });
    }

    const tierOrder: Record<TierId, number> = {
      bronze: 0,
      silver: 1,
      gold: 2,
      diamond: 3,
    };
    const currentTier = getTierForPoints(member.lifetimeEarned);
    if (tierOrder[currentTier.id] < tierOrder[reward.minTier]) {
      return res.status(403).json({
        error: `Requires ${reward.minTier.toUpperCase()} Star tier or above.`,
      });
    }
    if (member.points < reward.cost) {
      return res.status(400).json({
        error: `Need ${reward.cost - member.points} more points to redeem ${reward.title}.`,
      });
    }

    member.points -= reward.cost;
    const voucherCode = `STAR-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    member.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      pointsDelta: -reward.cost,
      type: 'redeem',
      title: `Redeemed: ${reward.title}`,
      detail: `Issued reward code ${voucherCode}`,
      voucherCode,
      createdAt: new Date().toISOString(),
    });
    if (member.transactions.length > 40) {
      member.transactions = member.transactions.slice(0, 40);
    }

    saveSocialStore(socialStore);

    return res.json({
      voucherCode,
      reward,
      member: serializeMember(member),
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
