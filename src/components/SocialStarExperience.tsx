import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Award,
  Check,
  Copy,
  Crown,
  ExternalLink,
  Flame,
  Gift,
  Heart,
  Link2,
  MousePointerClick,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { formatPrice, type Product, type SocialReview } from '../data/catalog';
import {
  mountSocialStarHeroScene,
  mountTierBadgeScene,
  type SocialStarHeroHandle,
  type SocialTierId,
  type TierBadgeHandle,
} from '../scene/socialStarScene';

type TeamId = 'team-aurum' | 'team-nebula' | 'team-eclipse';
type SocialPlatform = 'Instagram' | 'WhatsApp' | 'Facebook' | 'X' | 'YouTube';

interface PointRules {
  postApproved: number;
  verifiedViews100: number;
  referralClicks10: number;
  verifiedNewMember: number;
  referredPurchase: number;
  dailyChallenge: number;
}

interface TierConfig {
  id: SocialTierId;
  name: string;
  minPoints: number;
  maxPoints: number | null;
  accentColor: string;
  tagline: string;
  benefits: string[];
}

interface RewardOption {
  id: string;
  title: string;
  description: string;
  cost: number;
  minTier: SocialTierId;
}

interface TeamConfig {
  id: TeamId;
  name: string;
  motto: string;
  demoBasePoints: number;
  liveMemberPoints: number;
  accent: string;
}

interface DemoLeaderboardEntry {
  rank: number;
  handle: string;
  displayName: string;
  teamName: string;
  tier: string;
  points: number;
  weeklyDelta: string;
  isDemoData: boolean;
}

interface DemoStarSpotlight {
  handle: string;
  displayName: string;
  city: string;
  tier: string;
  highlightProductId: string;
  quote: string;
  verifiedReferralsLabel: string;
  isDemoData: boolean;
}

interface SubmissionRecord {
  id: string;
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

interface TransactionRecord {
  id: string;
  pointsDelta: number;
  type: 'earn' | 'redeem';
  title: string;
  detail: string;
  voucherCode?: string;
  createdAt: string;
}

interface MemberProfile {
  memberId: string;
  displayName: string;
  handle: string;
  referralCode: string;
  referredByCode: string | null;
  teamId: TeamId;
  points: number;
  lifetimeEarned: number;
  tier: TierConfig;
  nextTier: TierConfig | null;
  postsSubmitted: number;
  verifiedEngagement: number;
  referralClicks: number;
  successfulReferrals: number;
  referredPurchases: number;
  dailyChallengeCompletedToday: boolean;
  canClaimMystery: boolean;
  nextMysteryAt: string | null;
  joinedAt: string;
  submissions: SubmissionRecord[];
  transactions: TransactionRecord[];
}

interface SocialStarApiState {
  pointRules: PointRules;
  tiers: TierConfig[];
  rewards: RewardOption[];
  teams: TeamConfig[];
  demoLeaderboard: DemoLeaderboardEntry[];
  demoStarOfTheMonth: DemoStarSpotlight;
  referredByCode: string | null;
  member: MemberProfile | null;
}

interface SocialStarExperienceProps {
  products: Product[];
  reviews: SocialReview[];
  wishlistIds: string[];
  recentlyAddedId: string | null;
  incomingReferralCode: string | null;
  onAddReview: (review: Omit<SocialReview, 'id' | 'date'>) => void;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (product: Product) => void;
  onInspect: (product: Product) => void;
}

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Discover',
    desc: 'Explore interesting products crafted to spark curiosity and conversation.',
    icon: Sparkles,
  },
  {
    step: '02',
    title: 'Share',
    desc: 'Create promotional posts and share your unique referral link across platforms.',
    icon: Share2,
  },
  {
    step: '03',
    title: 'Earn',
    desc: 'Collect points from verified engagement, unique clicks, signups, and purchases.',
    icon: Award,
  },
  {
    step: '04',
    title: 'Redeem',
    desc: 'Exchange your points for store credits, privilege passes, and exclusive rewards.',
    icon: Gift,
  },
];

const PLATFORMS: SocialPlatform[] = ['Instagram', 'WhatsApp', 'Facebook', 'X', 'YouTube'];

const DEFAULT_POINT_RULES: PointRules = {
  postApproved: 20,
  verifiedViews100: 10,
  referralClicks10: 20,
  verifiedNewMember: 30,
  referredPurchase: 100,
  dailyChallenge: 15,
};

export function SocialStarExperience({
  products,
  reviews,
  wishlistIds,
  recentlyAddedId,
  incomingReferralCode,
  onAddReview,
  onToggleWishlist,
  onAddToCart,
  onInspect,
}: SocialStarExperienceProps) {
  const heroCanvasRef = useRef<HTMLDivElement | null>(null);
  const heroHandleRef = useRef<SocialStarHeroHandle | null>(null);
  const badgeCanvasRef = useRef<HTMLDivElement | null>(null);
  const badgeHandleRef = useRef<TierBadgeHandle | null>(null);
  const dashboardAnchorRef = useRef<HTMLDivElement | null>(null);

  const [heroContextLost, setHeroContextLost] = useState(false);
  const [loading, setLoading] = useState(true);
  const [programState, setProgramState] = useState<SocialStarApiState | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Selected 3D Membership Level Preview
  const [previewTierId, setPreviewTierId] = useState<SocialTierId>('gold');

  // Join Ambassador Form
  const [joinName, setJoinName] = useState('');
  const [joinHandle, setJoinHandle] = useState('');
  const [joinTeam, setJoinTeam] = useState<TeamId>('team-aurum');
  const [joining, setJoining] = useState(false);

  // Promotional Post Submission Form
  const [promoPlatform, setPromoPlatform] = useState<SocialPlatform>('Instagram');
  const [promoProductId, setPromoProductId] = useState(products[1]?.id ?? products[0]?.id ?? '');
  const [promoUrl, setPromoUrl] = useState('');
  const [promoCaption, setPromoCaption] = useState('');
  const [submittingPromo, setSubmittingPromo] = useState(false);

  // Interactive special action states
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [mysteryLoading, setMysteryLoading] = useState(false);
  const [mysteryRevealPts, setMysteryRevealPts] = useState<number | null>(null);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [switchingTeamId, setSwitchingTeamId] = useState<TeamId | null>(null);

  // Preserved Collector Impressions Form
  const [revAuthor, setRevAuthor] = useState('');
  const [revRole, setRevRole] = useState('');
  const [revLocation, setRevLocation] = useState('');
  const [revProductId, setRevProductId] = useState(products[0]?.id ?? '');
  const [revRating, setRevRating] = useState(5);
  const [revQuote, setRevQuote] = useState('');
  const [revSubmitted, setRevSubmitted] = useState(false);

  // Fetch authoritative Social Star state from backend
  useEffect(() => {
    let active = true;
    fetch('/api/social-star/state', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SocialStarApiState | null) => {
        if (!active || !data) return;
        setProgramState(data);
        if (data.member?.tier?.id) {
          setPreviewTierId(data.member.tier.id);
        }
      })
      .catch(() => {
        if (active) setActionError('Unable to reach the Social Star server right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Mount Hero 3D Golden Star scene
  useEffect(() => {
    const el = heroCanvasRef.current;
    if (!el) return;
    const handle = mountSocialStarHeroScene(
      el,
      () => setHeroContextLost(true),
      () => setHeroContextLost(false)
    );
    heroHandleRef.current = handle;
    return () => {
      heroHandleRef.current = null;
      handle.dispose();
    };
  }, []);

  // Mount Single Active 3D Membership Level Badge Scene
  useEffect(() => {
    const el = badgeCanvasRef.current;
    if (!el) return;
    const handle = mountTierBadgeScene(el, previewTierId);
    badgeHandleRef.current = handle;
    return () => {
      badgeHandleRef.current = null;
      handle.dispose();
    };
    // Intentionally mounted once cleanly; previewTierId updates go through setTier
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    badgeHandleRef.current?.setTier(previewTierId);
  }, [previewTierId]);

  const member = programState?.member ?? null;
  const pointRules = programState?.pointRules ?? DEFAULT_POINT_RULES;
  const tiers = programState?.tiers ?? [];
  const rewards = programState?.rewards ?? [];
  const teams = programState?.teams ?? [];
  const demoLeaderboard = programState?.demoLeaderboard ?? [];
  const demoStar = programState?.demoStarOfTheMonth ?? null;

  const productOfTheWeek = useMemo(() => {
    return products.find((p) => p.id === 'pocket-sunset') ?? products[0];
  }, [products]);

  const referralUrl = useMemo(() => {
    if (!member) return '';
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://unexpectedobjects.co';
    return `${origin}/?ref=${member.referralCode}`;
  }, [member]);

  const activePreviewTier = useMemo(() => {
    return tiers.find((t) => t.id === previewTierId) ?? tiers[2] ?? tiers[0];
  }, [tiers, previewTierId]);

  const tierProgress = useMemo(() => {
    if (!member) return { percent: 0, label: 'Join to begin earning points' };
    if (!member.nextTier) {
      return { percent: 100, label: 'Maximum Tier Reached · Sovereign Diamond Star' };
    }
    const span = member.nextTier.minPoints - member.tier.minPoints;
    const progressed = member.lifetimeEarned - member.tier.minPoints;
    const percent = Math.max(0, Math.min(100, Math.round((progressed / span) * 100)));
    const remaining = Math.max(0, member.nextTier.minPoints - member.lifetimeEarned);
    return {
      percent,
      label: `${remaining} pts until ${member.nextTier.name}`,
    };
  }, [member]);

  const flashNotice = (msg: string) => {
    setActionError(null);
    setActionNotice(msg);
    window.setTimeout(() => {
      setActionNotice((cur) => (cur === msg ? null : cur));
    }, 5000);
  };

  const scrollToDashboard = () => {
    heroHandleRef.current?.pulseCelebration();
    dashboardAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleJoinSocialStar = async (e: FormEvent) => {
    e.preventDefault();
    if (joining) return;
    setJoining(true);
    setActionError(null);

    try {
      const res = await fetch('/api/social-star/join', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          displayName: joinName,
          handle: joinHandle,
          teamId: joinTeam,
          referredByCode: incomingReferralCode ?? programState?.referredByCode ?? undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.member) {
        setActionError(data?.error ?? 'Could not join Social Star. Check your details.');
        return;
      }
      setProgramState((prev) => (prev ? { ...prev, member: data.member } : prev));
      setPreviewTierId(data.member.tier.id);
      heroHandleRef.current?.pulseCelebration();
      flashNotice(`Welcome to Social Star, ${data.member.displayName}! Your referral link is live.`);
    } catch {
      setActionError('Network error while enrolling. Please retry.');
    } finally {
      setJoining(false);
    }
  };

  const handleCopyReferral = async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setActionError('Clipboard unavailable — please select and copy your referral URL manually.');
    }
  };

  const handleCopyPromoCaption = async (product: Product) => {
    const codeSuffix = member ? ` Explore via my invite link: ${referralUrl}` : '';
    const text = `Discover ${product.name} from The Unexpected Objects Co. — ${product.subtitle}.${codeSuffix}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2500);
    } catch {
      setActionError('Clipboard unavailable right now.');
    }
  };

  const handleSubmitPromo = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingPromo) return;
    setSubmittingPromo(true);
    setActionError(null);

    try {
      const res = await fetch('/api/social-star/submissions', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          platform: promoPlatform,
          productId: promoProductId,
          postUrl: promoUrl,
          caption: promoCaption,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.member) {
        setActionError(data?.error ?? 'Unable to submit post for verification.');
        return;
      }
      setProgramState((prev) => (prev ? { ...prev, member: data.member } : prev));
      setPromoUrl('');
      setPromoCaption('');
      flashNotice(
        'Promotional post queued for curator verification. Points unlock once verified.'
      );
    } catch {
      setActionError('Network error while submitting promotional link.');
    } finally {
      setSubmittingPromo(false);
    }
  };

  const handleCompleteDailyChallenge = async () => {
    if (challengeLoading) return;
    setChallengeLoading(true);
    setActionError(null);

    try {
      const res = await fetch('/api/social-star/challenge', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.member) {
        setActionError(data?.error ?? 'Unable to complete today’s challenge.');
        return;
      }
      setProgramState((prev) => (prev ? { ...prev, member: data.member } : prev));
      heroHandleRef.current?.pulseCelebration();
      flashNotice(`Daily Social Challenge verified! +${data.awardedPoints} points awarded.`);
    } catch {
      setActionError('Network error while checking daily challenge.');
    } finally {
      setChallengeLoading(false);
    }
  };

  const handleClaimMysteryBonus = async () => {
    if (mysteryLoading) return;
    setMysteryLoading(true);
    setActionError(null);

    try {
      const res = await fetch('/api/social-star/mystery-bonus', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.member) {
        setActionError(data?.error ?? 'Mystery Bonus unavailable.');
        return;
      }
      setMysteryRevealPts(data.awardedPoints);
      setProgramState((prev) => (prev ? { ...prev, member: data.member } : prev));
      heroHandleRef.current?.pulseCelebration();
      flashNotice(`Celestial Mystery Bonus unlocked: +${data.awardedPoints} points!`);
    } catch {
      setActionError('Network error while claiming Mystery Bonus.');
    } finally {
      setMysteryLoading(false);
    }
  };

  const handleSwitchTeam = async (teamId: TeamId) => {
    if (!member || switchingTeamId || member.teamId === teamId) return;
    setSwitchingTeamId(teamId);
    setActionError(null);

    try {
      const res = await fetch('/api/social-star/team', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ teamId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.member) {
        setActionError(data?.error ?? 'Unable to switch team house.');
        return;
      }
      setProgramState((prev) =>
        prev
          ? {
              ...prev,
              member: data.member,
              teams: data.teams ?? prev.teams,
            }
          : prev
      );
      flashNotice('Team Star affiliation updated.');
    } catch {
      setActionError('Network error while updating Team Star affiliation.');
    } finally {
      setSwitchingTeamId(null);
    }
  };

  const handleRedeemReward = async (rewardId: string) => {
    if (!member || redeemingId) return;
    setRedeemingId(rewardId);
    setActionError(null);

    try {
      const res = await fetch('/api/social-star/redeem', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ rewardId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.member) {
        setActionError(data?.error ?? 'Unable to redeem reward.');
        return;
      }
      setProgramState((prev) => (prev ? { ...prev, member: data.member } : prev));
      heroHandleRef.current?.pulseCelebration();
      flashNotice(`Reward issued! Voucher code: ${data.voucherCode}`);
    } catch {
      setActionError('Network error while redeeming reward.');
    } finally {
      setRedeemingId(null);
    }
  };

  const handleReviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!revAuthor.trim() || !revQuote.trim()) return;
    onAddReview({
      author: revAuthor.trim(),
      role: revRole.trim() || 'Collector',
      location: revLocation.trim() || 'Worldwide',
      rating: revRating,
      quote: revQuote.trim(),
      productId: revProductId,
    });
    setRevAuthor('');
    setRevRole('');
    setRevLocation('');
    setRevQuote('');
    setRevRating(5);
    setRevSubmitted(true);
    window.setTimeout(() => setRevSubmitted(false), 3500);
  };

  return (
    <div
      className="relative min-h-full text-slate-100 overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 22% 14%, rgba(107, 33, 168, 0.34) 0%, rgba(16, 7, 34, 0.96) 45%, #04020a 100%)',
      }}
    >
      {/* Ambient Floating CSS Shimmer Stars (subtle cosmos atmosphere without blocking input) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="absolute top-20 left-[8%] w-72 h-72 rounded-full opacity-25"
          style={{
            background:
              'radial-gradient(circle, rgba(237,213,165,0.22) 0%, rgba(168,85,247,0.08) 45%, transparent 72%)',
          }}
        />
        <div
          className="absolute bottom-16 right-[10%] w-96 h-96 rounded-full opacity-30"
          style={{
            background:
              'radial-gradient(circle, rgba(147,51,234,0.28) 0%, rgba(59,7,100,0.08) 50%, transparent 75%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-14 space-y-16">
        {/* Global Status Toast / Error Bar */}
        {(actionError || actionNotice) && (
          <div
            role="status"
            className={`px-4 py-3 border text-xs sm:text-sm font-luxury-sans flex items-center justify-between gap-4 ${
              actionError
                ? 'bg-[#2a0c1b]/95 border-rose-400/50 text-rose-100'
                : 'bg-[#1a1033]/95 border-[#edd5a5]/55 text-[#f7e7c4]'
            }`}
          >
            <span>{actionError ?? actionNotice}</span>
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setActionNotice(null);
              }}
              className="text-[11px] uppercase tracking-[0.16em] text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ================================================================
            1. HERO STAGE: 3D GOLDEN STAR + LANDING CALLOUT
           ================================================================ */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center border border-[#edd5a5]/25 bg-[#0a0516]/90 p-6 sm:p-10 lg:p-12">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 border border-[#edd5a5]/35 bg-[#1b0c35]">
              <Star className="w-3.5 h-3.5 text-[#edd5a5] fill-current" />
              <span className="text-[10px] sm:text-[11px] font-luxury-sans uppercase tracking-[0.22em] text-[#edd5a5]">
                Social Star · Brand Ambassador Program
              </span>
            </div>

            <h2 className="font-display-serif text-3xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.06] tracking-[0.02em] bg-clip-text text-transparent bg-gradient-to-r from-[#fff3d6] via-[#edd5a5] to-[#d8b4fe]">
              Don&apos;t Just Shop. Become the Star.
            </h2>

            <p className="font-editorial-italic italic text-xl sm:text-2xl text-purple-200/90 max-w-2xl">
              Share the excitement. Inspire the world. Earn your rewards.
            </p>

            <p className="font-luxury-sans text-sm text-slate-300 leading-relaxed max-w-xl">
              Promote extraordinary objects from The Unexpected Objects Co. across Instagram,
              WhatsApp, Facebook, and beyond. Collect verified engagement points, unlock 3D
              collector tiers, and claim genuine atelier rewards.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={scrollToDashboard}
                className="inline-flex items-center justify-center gap-2.5 min-h-[46px] px-7 py-3 bg-gradient-to-r from-[#edd5a5] via-[#f5dcab] to-[#d4a353] hover:brightness-105 text-[#120724] font-luxury-sans text-xs font-semibold tracking-[0.2em] uppercase cursor-pointer transition-all shadow-[0_0_24px_rgba(237,213,165,0.28)] whitespace-nowrap"
              >
                <Crown className="w-4 h-4 shrink-0" />
                <span>{member ? 'OPEN MY STAR DASHBOARD' : 'JOIN SOCIAL STAR'}</span>
              </button>

              <button
                type="button"
                onClick={() => heroHandleRef.current?.pulseCelebration()}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 border border-purple-300/35 bg-[#150a29] hover:bg-[#221142] text-purple-100 font-luxury-sans text-xs uppercase tracking-[0.18em] cursor-pointer transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-[#edd5a5] shrink-0" />
                <span>Ignite 3D Star</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative h-[320px] sm:h-[380px] border border-purple-300/20 bg-[#05020c] overflow-hidden">
            <div
              ref={heroCanvasRef}
              className="w-full h-full cursor-pointer"
              aria-label="Interactive animated 3D Golden Star centerpiece"
            />
            {heroContextLost && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#090418] text-xs font-luxury-sans text-[#edd5a5]">
                Celestial Star Renderer Paused
              </div>
            )}
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between text-[10px] font-luxury-sans uppercase tracking-[0.18em] text-purple-200/70">
              <span>Move cursor to tilt</span>
              <span className="text-[#edd5a5]">Click star to pulse</span>
            </div>
          </div>
        </section>

        {/* ================================================================
            2. HOW IT WORKS (4 ANIMATED STEPS)
           ================================================================ */}
        <section>
          <div className="mb-8">
            <p className="font-luxury-sans text-[11px] uppercase tracking-[0.24em] text-[#edd5a5] mb-2">
              Ambassador Journey
            </p>
            <h3 className="font-display-serif text-2xl sm:text-3xl font-semibold uppercase tracking-wide text-white">
              How It Works
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_IT_WORKS_STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.08 }}
                  className="group relative bg-[#0c071c]/92 border border-purple-300/20 hover:border-[#edd5a5]/55 p-6 transition-colors"
                >
                  <div className="flex items-center justify-between mb-5">
                    <span className="font-display-serif text-2xl text-[#edd5a5]/85">
                      {item.step}
                    </span>
                    <div className="w-10 h-10 flex items-center justify-center border border-[#edd5a5]/35 bg-[#1b0d36] text-[#edd5a5] group-hover:scale-105 transition-transform">
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                  <h4 className="font-display-serif text-lg uppercase tracking-wide text-white mb-2">
                    {item.title}
                  </h4>
                  <p className="font-luxury-sans text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {item.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* ================================================================
            3. REWARD POINTS SYSTEM & HONEST VERIFICATION MODEL
           ================================================================ */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-[#0c071c]/92 border border-purple-300/20 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="font-luxury-sans text-[11px] uppercase tracking-[0.24em] text-[#edd5a5] mb-2">
                Rewards &amp; Benefits
              </p>
              <h3 className="font-display-serif text-2xl sm:text-3xl font-semibold uppercase tracking-wide text-white mb-6">
                Verified Points Schedule
              </h3>

              <div className="space-y-3">
                {[
                  {
                    label: 'Create an approved promotional post',
                    pts: pointRules.postApproved,
                    verification: 'Curator Review Queue',
                  },
                  {
                    label: 'Reach 100 verified views on a campaign post',
                    pts: pointRules.verifiedViews100,
                    verification: 'Platform API / Proof Check',
                  },
                  {
                    label: 'Generate 10 verified unique link clicks',
                    pts: pointRules.referralClicks10,
                    verification: 'Live Server Tracking',
                  },
                  {
                    label: 'Bring one verified new Social Star member',
                    pts: pointRules.verifiedNewMember,
                    verification: 'Live Server Tracking',
                  },
                  {
                    label: 'Generate one successful referred purchase',
                    pts: pointRules.referredPurchase,
                    verification: 'Live Checkout Attribution',
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 bg-[#140a2b]/85 border border-purple-300/15"
                  >
                    <div>
                      <p className="font-luxury-sans text-sm text-slate-100">{row.label}</p>
                      <p className="font-luxury-sans text-[11px] uppercase tracking-[0.14em] text-purple-300/80">
                        {row.verification}
                      </p>
                    </div>
                    <span className="font-display-serif text-lg text-[#edd5a5] tabular-nums shrink-0">
                      +{row.pts} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#120926]/92 border border-[#edd5a5]/30 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 text-[#edd5a5] mb-3">
                <ShieldCheck className="w-5 h-5" />
                <span className="font-luxury-sans text-[11px] uppercase tracking-[0.2em]">
                  Anti-Fraud &amp; Integrity Shield
                </span>
              </div>
              <h4 className="font-display-serif text-xl uppercase tracking-wide text-white mb-3">
                Real Tracking. Zero Fake Metrics.
              </h4>
              <ul className="space-y-3 text-xs sm:text-sm font-luxury-sans text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#edd5a5] shrink-0 mt-0.5" />
                  <span>
                    Unique referral clicks, member signups, and referred checkouts are
                    cryptographically tracked on our server and deduplicated per visitor.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#edd5a5] shrink-0 mt-0.5" />
                  <span>
                    Self-referrals, duplicate post URLs, and rapid spam submissions are
                    automatically rejected by the backend.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#edd5a5] shrink-0 mt-0.5" />
                  <span>
                    Submitted Instagram, WhatsApp, and Facebook links stay{' '}
                    <strong className="text-purple-200">Pending Verification</strong> until an
                    approved platform integration or curator check confirms them.
                  </span>
                </li>
              </ul>
            </div>

            <div className="p-4 bg-[#080412] border border-purple-300/20 text-xs font-luxury-sans text-purple-200/85">
              Ambassador rewards are stored securely in server sessions and tied to your signed
              collector credential.
            </div>
          </div>
        </section>

        {/* ================================================================
            4. FOUR MEMBERSHIP LEVELS + LIVE 3D BADGE INSPECTOR
           ================================================================ */}
        <section className="bg-[#0a0518]/92 border border-purple-300/25 p-6 sm:p-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="font-luxury-sans text-[11px] uppercase tracking-[0.24em] text-[#edd5a5] mb-2">
                Collector Prestige Tiers
              </p>
              <h3 className="font-display-serif text-2xl sm:text-3xl font-semibold uppercase tracking-wide text-white">
                Membership Levels &amp; 3D Badges
              </h3>
            </div>
            <p className="font-luxury-sans text-xs text-slate-400">
              Select any tier below to inspect its animated 3D collector medallion.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 bg-[#05020d] border border-[#edd5a5]/25">
              <div
                ref={badgeCanvasRef}
                className="w-full h-[240px] sm:h-[260px]"
                aria-label="3D rotating membership level badge"
              />
              {activePreviewTier && (
                <div className="text-center mt-2">
                  <p
                    className="font-display-serif text-xl uppercase tracking-wider"
                    style={{ color: activePreviewTier.accentColor }}
                  >
                    {activePreviewTier.name}
                  </p>
                  <p className="font-luxury-sans text-xs text-slate-400 mt-1">
                    {activePreviewTier.tagline} ·{' '}
                    {activePreviewTier.maxPoints !== null
                      ? `${activePreviewTier.minPoints.toLocaleString()}–${activePreviewTier.maxPoints.toLocaleString()} points`
                      : `${activePreviewTier.minPoints.toLocaleString()}+ points`}
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {tiers.map((tier) => {
                const isSelected = previewTierId === tier.id;
                const isCurrent = member?.tier.id === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setPreviewTierId(tier.id)}
                    className={`text-left p-5 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#1a0d36] border-[#edd5a5] shadow-[0_0_24px_rgba(237,213,165,0.16)]'
                        : 'bg-[#0e0720] border-purple-300/20 hover:border-purple-300/45'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className="font-display-serif text-base sm:text-lg uppercase tracking-wide"
                          style={{ color: tier.accentColor }}
                        >
                          {tier.name}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 text-[10px] font-luxury-sans uppercase tracking-[0.14em] bg-[#edd5a5] text-[#110621] font-semibold">
                            Your Tier
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-luxury-sans text-[#edd5a5]/85 tabular-nums mb-3">
                        {tier.maxPoints !== null
                          ? `${tier.minPoints.toLocaleString()} – ${tier.maxPoints.toLocaleString()} pts`
                          : `${tier.minPoints.toLocaleString()}+ pts`}
                      </p>
                      <ul className="space-y-1.5 text-xs font-luxury-sans text-slate-300">
                        {tier.benefits.map((b) => (
                          <li key={b} className="flex items-start gap-2">
                            <span
                              className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                              style={{ backgroundColor: tier.accentColor }}
                            />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================
            5. JOIN SOCIAL STAR OR PERSONAL AMBASSADOR DASHBOARD
           ================================================================ */}
        <section ref={dashboardAnchorRef} className="scroll-mt-8">
          {loading ? (
            <div className="bg-[#0c071c]/90 border border-purple-300/20 p-10 text-center font-luxury-sans text-sm text-purple-200">
              Synchronizing your Social Star ambassador vault...
            </div>
          ) : !member ? (
            <div className="bg-[#0e0722]/95 border border-[#edd5a5]/40 p-6 sm:p-10 max-w-4xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-purple-300/20 pb-5 mb-6">
                <div>
                  <p className="font-luxury-sans text-[11px] uppercase tracking-[0.22em] text-[#edd5a5]">
                    Create Ambassador Credential
                  </p>
                  <h3 className="font-display-serif text-2xl sm:text-3xl font-semibold uppercase tracking-wide text-white mt-1">
                    Join Social Star
                  </h3>
                </div>
                {(incomingReferralCode || programState?.referredByCode) && (
                  <div className="px-3.5 py-2 bg-[#1c0e38] border border-[#edd5a5]/40 text-xs font-luxury-sans text-[#edd5a5]">
                    Invited via referral:{' '}
                    <strong>{incomingReferralCode ?? programState?.referredByCode}</strong>
                  </div>
                )}
              </div>

              <form onSubmit={handleJoinSocialStar} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-luxury-sans uppercase tracking-[0.16em] text-purple-200 mb-2">
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={48}
                      value={joinName}
                      onChange={(e) => setJoinName(e.target.value)}
                      placeholder="e.g. Aria Vance"
                      className="w-full px-3.5 py-3 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/25 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#edd5a5]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-luxury-sans uppercase tracking-[0.16em] text-purple-200 mb-2">
                      Public Handle
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={24}
                      value={joinHandle}
                      onChange={(e) => setJoinHandle(e.target.value)}
                      placeholder="e.g. aria.atelier"
                      className="w-full px-3.5 py-3 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/25 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#edd5a5]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-luxury-sans uppercase tracking-[0.16em] text-purple-200 mb-2">
                    Select Your Team Star House
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {teams.map((t) => {
                      const active = joinTeam === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setJoinTeam(t.id)}
                          className={`p-3.5 text-left border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#211044] border-[#edd5a5]'
                              : 'bg-[#070312] border-purple-300/20 hover:border-purple-300/45'
                          }`}
                        >
                          <p
                            className="font-display-serif text-sm uppercase tracking-wide"
                            style={{ color: t.accent }}
                          >
                            {t.name}
                          </p>
                          <p className="text-[11px] font-luxury-sans text-slate-400 mt-1">
                            {t.motto}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={joining}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-8 py-3 bg-[#edd5a5] hover:bg-[#f5e1b8] text-[#110621] font-luxury-sans text-xs font-semibold uppercase tracking-[0.2em] cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Crown className="w-4 h-4" />
                  <span>{joining ? 'Activating Profile...' : 'JOIN SOCIAL STAR NOW'}</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Dashboard Header + Tier Progress */}
              <div className="bg-[#0e0722]/95 border border-[#edd5a5]/40 p-6 sm:p-8">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-purple-300/20">
                  <div>
                    <div className="flex flex-wrap items-center gap-3 mb-2">
                      <span className="px-2.5 py-1 text-[10px] font-luxury-sans font-semibold uppercase tracking-[0.18em] bg-[#edd5a5] text-[#120724]">
                        {member.tier.name}
                      </span>
                      <span className="text-xs font-luxury-sans text-purple-200">
                        @{member.handle} · Code: <strong className="text-white">{member.referralCode}</strong>
                      </span>
                    </div>
                    <h3 className="font-display-serif text-2xl sm:text-3xl font-semibold uppercase tracking-wide text-white">
                      {member.displayName}&apos;s Ambassador Dashboard
                    </h3>
                  </div>

                  {/* Unique Referral Link Box */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-[#05020d] border border-purple-300/30 p-2.5">
                    <div className="flex items-center gap-2 px-2 text-xs font-luxury-sans text-slate-300 truncate max-w-xs">
                      <Link2 className="w-4 h-4 text-[#edd5a5] shrink-0" />
                      <span className="truncate">{referralUrl}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyReferral}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-2 bg-[#edd5a5] hover:bg-[#f5e1b8] text-[#120724] text-[11px] font-luxury-sans font-semibold uppercase tracking-[0.16em] cursor-pointer whitespace-nowrap"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>

                {/* Progress Towards Next Membership Level */}
                <div className="mt-6">
                  <div className="flex items-center justify-between text-xs font-luxury-sans mb-2">
                    <span className="text-purple-200 uppercase tracking-[0.14em]">
                      Progress Toward Next Tier
                    </span>
                    <span className="text-[#edd5a5] tabular-nums">{tierProgress.label}</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#05020d] border border-purple-300/20 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#a855f7] via-[#d8b4fe] to-[#edd5a5] transition-all duration-500"
                      style={{ width: `${tierProgress.percent}%` }}
                    />
                  </div>
                </div>

                {/* 6 Core Dashboard Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 mt-6">
                  {[
                    {
                      label: 'Available Points',
                      value: member.points.toLocaleString(),
                      icon: Star,
                    },
                    {
                      label: 'Lifetime Earned',
                      value: member.lifetimeEarned.toLocaleString(),
                      icon: Trophy,
                    },
                    {
                      label: 'Posts Submitted',
                      value: String(member.postsSubmitted),
                      icon: Send,
                    },
                    {
                      label: 'Verified Engagements',
                      value: String(member.verifiedEngagement),
                      icon: ShieldCheck,
                    },
                    {
                      label: 'Referral Clicks',
                      value: String(member.referralClicks),
                      icon: MousePointerClick,
                    },
                    {
                      label: 'Successful Referrals',
                      value: String(member.successfulReferrals),
                      icon: Users,
                    },
                  ].map((stat) => {
                    const StatIcon = stat.icon;
                    return (
                      <div
                        key={stat.label}
                        className="p-4 bg-[#070314] border border-purple-300/20"
                      >
                        <StatIcon className="w-4 h-4 text-[#edd5a5] mb-2" />
                        <p className="font-display-serif text-xl sm:text-2xl text-white tabular-nums">
                          {stat.value}
                        </p>
                        <p className="font-luxury-sans text-[10px] uppercase tracking-[0.14em] text-slate-400 mt-1">
                          {stat.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Submit Promo Post + Available Rewards + Transactions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Submit Promotional Post */}
                <div className="lg:col-span-6 bg-[#0b061a]/95 border border-purple-300/25 p-6 space-y-5">
                  <div>
                    <h4 className="font-display-serif text-xl uppercase tracking-wide text-white">
                      Submit Promotional Post
                    </h4>
                    <p className="font-luxury-sans text-xs text-slate-400 mt-1">
                      Share your Instagram, WhatsApp, or Facebook campaign post for verification.
                    </p>
                  </div>

                  <form onSubmit={handleSubmitPromo} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={promoPlatform}
                        onChange={(e) => setPromoPlatform(e.target.value as SocialPlatform)}
                        aria-label="Social platform"
                        className="px-3.5 py-2.5 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/25 text-white focus:outline-none focus:border-[#edd5a5]"
                      >
                        {PLATFORMS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>

                      <select
                        value={promoProductId}
                        onChange={(e) => setPromoProductId(e.target.value)}
                        aria-label="Promoted product"
                        className="px-3.5 py-2.5 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/25 text-white focus:outline-none focus:border-[#edd5a5]"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <input
                      type="url"
                      required
                      value={promoUrl}
                      onChange={(e) => setPromoUrl(e.target.value)}
                      placeholder="https://instagram.com/p/... or share URL"
                      className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/25 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#edd5a5]"
                    />

                    <input
                      type="text"
                      maxLength={220}
                      value={promoCaption}
                      onChange={(e) => setPromoCaption(e.target.value)}
                      placeholder="Short note or campaign caption (optional)"
                      className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/25 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#edd5a5]"
                    />

                    <button
                      type="submit"
                      disabled={submittingPromo}
                      className="w-full min-h-[42px] py-2.5 px-5 bg-[#1d0e3b] hover:bg-[#2a1454] border border-[#edd5a5]/55 text-[#edd5a5] font-luxury-sans text-xs font-semibold uppercase tracking-[0.18em] cursor-pointer transition-colors disabled:opacity-60"
                    >
                      {submittingPromo ? 'Submitting URL...' : 'Submit For Verification'}
                    </button>
                  </form>

                  {/* Submitted Posts Ledger */}
                  <div className="pt-4 border-t border-purple-300/15 space-y-2.5 max-h-60 overflow-y-auto">
                    <p className="text-[11px] font-luxury-sans uppercase tracking-[0.16em] text-purple-200">
                      Recent Promotional Submissions ({member.submissions.length})
                    </p>
                    {member.submissions.length === 0 ? (
                      <p className="text-xs font-luxury-sans text-slate-500">
                        No promotional URLs submitted yet.
                      </p>
                    ) : (
                      member.submissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="p-3 bg-[#06020f] border border-purple-300/15 text-xs font-luxury-sans space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-white font-medium">{sub.platform}</span>
                            <span className="px-2 py-0.5 text-[10px] uppercase tracking-wider bg-amber-500/15 border border-[#edd5a5]/40 text-[#edd5a5]">
                              {sub.status.replace('_', ' ')}
                            </span>
                          </div>
                          <a
                            href={sub.postUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-purple-300 hover:text-[#edd5a5] break-all"
                          >
                            <span>{sub.postUrl}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                          <p className="text-[11px] text-slate-400">{sub.verificationNote}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Available Rewards & Previous Reward Transactions */}
                <div className="lg:col-span-6 space-y-6">
                  <div className="bg-[#0b061a]/95 border border-purple-300/25 p-6">
                    <h4 className="font-display-serif text-xl uppercase tracking-wide text-white mb-1">
                      Available Rewards
                    </h4>
                    <p className="font-luxury-sans text-xs text-slate-400 mb-4">
                      Redeem earned points for verified collector voucher codes.
                    </p>

                    <div className="space-y-3">
                      {rewards.map((rw) => {
                        const affordable = member.points >= rw.cost;
                        return (
                          <div
                            key={rw.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-[#06020f] border border-purple-300/20"
                          >
                            <div>
                              <p className="font-display-serif text-sm text-white uppercase tracking-wide">
                                {rw.title}
                              </p>
                              <p className="font-luxury-sans text-xs text-slate-400 mt-0.5">
                                {rw.description}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={!affordable || redeemingId === rw.id}
                              onClick={() => handleRedeemReward(rw.id)}
                              className={`min-h-[38px] px-4 py-2 text-[11px] font-luxury-sans font-semibold uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer transition-colors ${
                                affordable
                                  ? 'bg-[#edd5a5] hover:bg-[#f5e1b8] text-[#110621]'
                                  : 'bg-[#130a26] border border-purple-300/20 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {redeemingId === rw.id ? 'Redeeming...' : `Redeem · ${rw.cost} pts`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Transactions Ledger */}
                  <div className="bg-[#0b061a]/95 border border-purple-300/25 p-6">
                    <h4 className="font-display-serif text-lg uppercase tracking-wide text-white mb-3">
                      Previous Reward Transactions
                    </h4>
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {member.transactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-3 p-3 bg-[#06020f] border border-purple-300/15 text-xs font-luxury-sans"
                        >
                          <div>
                            <p className="text-slate-100 font-medium">{tx.title}</p>
                            <p className="text-slate-400 text-[11px]">{tx.detail}</p>
                          </div>
                          <span
                            className={`font-display-serif text-sm tabular-nums shrink-0 ${
                              tx.pointsDelta > 0
                                ? 'text-[#edd5a5]'
                                : tx.pointsDelta < 0
                                  ? 'text-purple-300'
                                  : 'text-slate-400'
                            }`}
                          >
                            {tx.pointsDelta > 0
                              ? `+${tx.pointsDelta}`
                              : tx.pointsDelta}{' '}
                            pts
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ================================================================
            6. SPECIAL INTERACTIVE FEATURES
               (Daily Challenge, Mystery Bonus, Product of the Week,
                Star of the Month, Weekly Demo Leaderboard, Team Star)
           ================================================================ */}
        <section className="space-y-6">
          <div>
            <p className="font-luxury-sans text-[11px] uppercase tracking-[0.24em] text-[#edd5a5] mb-2">
              Live Events &amp; Community Highlights
            </p>
            <h3 className="font-display-serif text-2xl sm:text-3xl font-semibold uppercase tracking-wide text-white">
              Special Ambassador Experiences
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Daily Social Challenge */}
            <div className="bg-[#0d071f]/95 border border-purple-300/25 p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-luxury-sans uppercase tracking-[0.16em] text-[#edd5a5]">
                    <Flame className="w-4 h-4" />
                    Daily Social Challenge
                  </span>
                  <span className="text-xs font-display-serif text-[#edd5a5]">
                    +{pointRules.dailyChallenge} pts
                  </span>
                </div>
                <h4 className="font-display-serif text-lg text-white uppercase tracking-wide mb-2">
                  Spotlight The Unnecessary
                </h4>
                <p className="font-luxury-sans text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Craft a short creative story prompt around today&apos;s featured object and
                  share your studio perspective with friends.
                </p>
              </div>
              <button
                type="button"
                disabled={!member || member.dailyChallengeCompletedToday || challengeLoading}
                onClick={handleCompleteDailyChallenge}
                className={`w-full min-h-[42px] py-2.5 px-4 text-xs font-luxury-sans font-semibold uppercase tracking-[0.16em] cursor-pointer transition-colors ${
                  member?.dailyChallengeCompletedToday
                    ? 'bg-emerald-950/60 border border-emerald-400/40 text-emerald-200 cursor-default'
                    : member
                      ? 'bg-[#edd5a5] hover:bg-[#f5e1b8] text-[#110621]'
                      : 'bg-[#140a2b] border border-purple-300/25 text-slate-400 cursor-not-allowed'
                }`}
              >
                {!member
                  ? 'Join Social Star First'
                  : member.dailyChallengeCompletedToday
                    ? 'Completed Today ✓'
                    : challengeLoading
                      ? 'Verifying...'
                      : `Complete Challenge (+${pointRules.dailyChallenge} pts)`}
              </button>
            </div>

            {/* Mystery Bonus */}
            <div className="bg-[#0d071f]/95 border border-[#edd5a5]/35 p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-luxury-sans uppercase tracking-[0.16em] text-[#edd5a5]">
                    <Sparkles className="w-4 h-4" />
                    Mystery Bonus
                  </span>
                  <span className="text-[11px] font-luxury-sans uppercase tracking-wider text-purple-300">
                    24h Vault Drop
                  </span>
                </div>
                <h4 className="font-display-serif text-lg text-white uppercase tracking-wide mb-2">
                  Celestial Star Capsule
                </h4>
                <p className="font-luxury-sans text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {mysteryRevealPts
                    ? `You unlocked a surprise drop of +${mysteryRevealPts} ambassador points!`
                    : 'Open your daily celestial vault once every 24 hours for +10 to +40 surprise points.'}
                </p>
              </div>
              <button
                type="button"
                disabled={!member || !member.canClaimMystery || mysteryLoading}
                onClick={handleClaimMysteryBonus}
                className={`w-full min-h-[42px] py-2.5 px-4 text-xs font-luxury-sans font-semibold uppercase tracking-[0.16em] cursor-pointer transition-colors ${
                  member && member.canClaimMystery
                    ? 'bg-gradient-to-r from-[#7e22ce] to-[#a855f7] hover:brightness-110 text-white border border-[#edd5a5]/45'
                    : 'bg-[#140a2b] border border-purple-300/25 text-slate-400 cursor-not-allowed'
                }`}
              >
                {!member
                  ? 'Join Social Star First'
                  : !member.canClaimMystery
                    ? 'Vault Cooldown Active'
                    : mysteryLoading
                      ? 'Opening Vault...'
                      : 'Open Mystery Bonus'}
              </button>
            </div>

            {/* Star of the Month (Explicitly Labeled Demo Data) */}
            {demoStar && (
              <div className="bg-[#0d071f]/95 border border-purple-300/25 p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-luxury-sans uppercase tracking-[0.16em] text-[#edd5a5]">
                      <Crown className="w-4 h-4" />
                      Star of the Month
                    </span>
                    <span className="px-2 py-0.5 text-[10px] font-luxury-sans uppercase tracking-wider bg-purple-900/60 border border-purple-300/35 text-purple-200">
                      Demo Showcase
                    </span>
                  </div>
                  <h4 className="font-display-serif text-lg text-white">
                    {demoStar.displayName}{' '}
                    <span className="text-xs font-luxury-sans text-[#edd5a5]">
                      {demoStar.handle}
                    </span>
                  </h4>
                  <p className="text-[11px] font-luxury-sans text-purple-300 mb-2">
                    {demoStar.city} · {demoStar.tier}
                  </p>
                  <p className="font-editorial-italic italic text-sm text-slate-200 leading-relaxed">
                    &ldquo;{demoStar.quote}&rdquo;
                  </p>
                </div>
                <p className="text-[11px] font-luxury-sans text-slate-400 border-t border-purple-300/15 pt-2.5">
                  {demoStar.verifiedReferralsLabel}
                </p>
              </div>
            )}
          </div>

          {/* Product of the Week + Team Star Competitions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Product of the Week */}
            {productOfTheWeek && (
              <div className="lg:col-span-5 bg-[#0c071c]/95 border border-[#edd5a5]/30 p-6 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="text-[11px] font-luxury-sans uppercase tracking-[0.2em] text-[#edd5a5]">
                      Product of the Week
                    </span>
                    <span className="text-xs font-luxury-sans text-[#edd5a5] tabular-nums">
                      {formatPrice(productOfTheWeek.price)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspect(productOfTheWeek)}
                    className="block w-full aspect-[16/10] overflow-hidden border border-purple-300/20 mb-4 cursor-pointer group"
                  >
                    <img
                      src={productOfTheWeek.image}
                      alt={productOfTheWeek.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </button>
                  <h4 className="font-display-serif text-xl text-white uppercase tracking-wide">
                    {productOfTheWeek.name}
                  </h4>
                  <p className="font-luxury-sans text-xs text-slate-300 mt-1.5 leading-relaxed">
                    {productOfTheWeek.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopyPromoCaption(productOfTheWeek)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 bg-[#1c0e3a] hover:bg-[#2a1554] border border-[#edd5a5]/45 text-[#edd5a5] text-[11px] font-luxury-sans uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
                  >
                    {copiedCaption ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedCaption ? 'Promo Copied!' : 'Copy Share Caption'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToCart(productOfTheWeek)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 bg-[#edd5a5] hover:bg-[#f5e1b8] text-[#110621] text-[11px] font-luxury-sans font-semibold uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add to Cart</span>
                  </button>
                </div>
              </div>
            )}

            {/* Team Star Competitions */}
            <div className="lg:col-span-7 bg-[#0c071c]/95 border border-purple-300/25 p-6 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <p className="text-[11px] font-luxury-sans uppercase tracking-[0.2em] text-[#edd5a5]">
                      Team Star Competitions
                    </p>
                    <h4 className="font-display-serif text-xl uppercase tracking-wide text-white mt-0.5">
                      Collector House Standings
                    </h4>
                  </div>
                  <span className="px-2.5 py-1 text-[10px] font-luxury-sans uppercase tracking-[0.14em] bg-purple-900/50 border border-purple-300/30 text-purple-200">
                    Demo Baseline + Live Points
                  </span>
                </div>

                <div className="space-y-3.5">
                  {teams.map((team) => {
                    const isMemberTeam = member?.teamId === team.id;
                    const combinedTotal = team.demoBasePoints + team.liveMemberPoints;
                    return (
                      <div
                        key={team.id}
                        className={`p-4 border transition-colors ${
                          isMemberTeam
                            ? 'bg-[#190c35] border-[#edd5a5]/70'
                            : 'bg-[#060210] border-purple-300/20'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: team.accent }}
                              />
                              <h5 className="font-display-serif text-base uppercase tracking-wide text-white">
                                {team.name}
                              </h5>
                              {isMemberTeam && (
                                <span className="px-2 py-0.5 text-[10px] font-luxury-sans uppercase bg-[#edd5a5] text-[#110621] font-semibold">
                                  Joined
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-luxury-sans text-slate-400 mt-1">
                              {team.motto}
                            </p>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <div className="text-right font-luxury-sans">
                              <p className="font-display-serif text-lg text-[#edd5a5] tabular-nums">
                                {combinedTotal.toLocaleString()} pts
                              </p>
                              <p className="text-[10px] text-slate-400 tabular-nums">
                                Demo: {team.demoBasePoints.toLocaleString()} · Live: +{team.liveMemberPoints.toLocaleString()}
                              </p>
                            </div>
                            {member && !isMemberTeam && (
                              <button
                                type="button"
                                disabled={switchingTeamId === team.id}
                                onClick={() => handleSwitchTeam(team.id)}
                                className="px-3 py-1.5 text-[11px] font-luxury-sans uppercase tracking-[0.14em] border border-purple-300/35 hover:border-[#edd5a5] text-purple-100 cursor-pointer"
                              >
                                {switchingTeamId === team.id ? '...' : 'Join House'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Weekly Leaderboard (Explicitly Marked Demo Data) */}
          <div className="bg-[#0b061a]/95 border border-purple-300/25 p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <p className="font-luxury-sans text-[11px] uppercase tracking-[0.22em] text-[#edd5a5] mb-1">
                  Seasonal Rankings
                </p>
                <h4 className="font-display-serif text-xl sm:text-2xl uppercase tracking-wide text-white">
                  Weekly Leaderboard
                </h4>
              </div>
              <span className="inline-flex items-center gap-2 px-3 py-1.5 text-[11px] font-luxury-sans uppercase tracking-[0.14em] bg-purple-950 border border-[#edd5a5]/35 text-[#edd5a5]">
                <Trophy className="w-3.5 h-3.5" />
                <span>Clearly Labeled Demo Data</span>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm font-luxury-sans">
                <thead>
                  <tr className="border-b border-purple-300/20 text-[11px] uppercase tracking-[0.16em] text-purple-200/80">
                    <th className="py-3 pr-4">Rank</th>
                    <th className="py-3 pr-4">Ambassador</th>
                    <th className="py-3 pr-4">House</th>
                    <th className="py-3 pr-4">Level</th>
                    <th className="py-3 pr-4">Weekly Gain</th>
                    <th className="py-3 text-right">Points (Demo)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-300/12">
                  {demoLeaderboard.map((row) => (
                    <tr key={row.handle} className="hover:bg-[#140a2a]/60">
                      <td className="py-3.5 pr-4 font-display-serif text-[#edd5a5]">
                        #{row.rank}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="text-white font-medium">{row.displayName}</span>{' '}
                        <span className="text-slate-400">{row.handle}</span>
                      </td>
                      <td className="py-3.5 pr-4 text-purple-200">{row.teamName}</td>
                      <td className="py-3.5 pr-4 text-slate-300">{row.tier}</td>
                      <td className="py-3.5 pr-4 text-emerald-300">{row.weeklyDelta}</td>
                      <td className="py-3.5 text-right font-display-serif text-[#edd5a5] tabular-nums">
                        {row.points.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {member && (
                    <tr className="bg-[#1b0d38]/90 border-t-2 border-[#edd5a5]/50">
                      <td className="py-3.5 pr-4 font-display-serif text-[#edd5a5]">YOU</td>
                      <td className="py-3.5 pr-4">
                        <span className="text-white font-semibold">{member.displayName}</span>{' '}
                        <span className="text-[#edd5a5]">@{member.handle}</span>
                      </td>
                      <td className="py-3.5 pr-4 text-purple-200">
                        {teams.find((t) => t.id === member.teamId)?.name ?? 'House Aurum'}
                      </td>
                      <td className="py-3.5 pr-4 text-[#edd5a5]">{member.tier.name}</td>
                      <td className="py-3.5 pr-4 text-cyan-300">Live Account</td>
                      <td className="py-3.5 text-right font-display-serif text-white tabular-nums">
                        {member.lifetimeEarned.toLocaleString()}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ================================================================
            7. PRESERVED COLLECTOR COMMUNITY REVIEWS
           ================================================================ */}
        <section className="pt-4 border-t border-purple-300/20">
          <div className="mb-8">
            <p className="font-luxury-sans text-[11px] uppercase tracking-[0.22em] text-[#edd5a5] mb-2">
              Collector Community Archive
            </p>
            <h3 className="font-display-serif text-2xl sm:text-3xl font-semibold uppercase tracking-wide text-white mb-2">
              Voices From The Unnecessary
            </h3>
            <p className="font-luxury-sans text-sm text-slate-300 max-w-2xl">
              Real impressions from architects, industrial designers, and collectors who gave an
              unexpected object a permanent place on their desk.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 mb-10">
            {reviews.map((rev) => {
              const featured = products.find((p) => p.id === rev.productId) ?? products[0];
              const isSaved = wishlistIds.includes(featured.id);
              const isAdded = recentlyAddedId === featured.id;
              return (
                <article
                  key={rev.id}
                  className="bg-[#0b061a]/92 border border-purple-300/20 p-6 flex flex-col justify-between gap-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-4">
                      <div
                        className="flex items-center gap-1 text-[#edd5a5]"
                        aria-label={`${rev.rating} out of 5 stars`}
                      >
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < rev.rating ? 'fill-current' : 'text-slate-600'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-luxury-sans text-slate-400">
                        {rev.date}
                      </span>
                    </div>

                    <blockquote className="font-editorial-italic italic text-xl sm:text-2xl text-slate-100 leading-snug mb-4">
                      &ldquo;{rev.quote}&rdquo;
                    </blockquote>

                    <div className="text-xs font-luxury-sans text-slate-300">
                      <span className="font-semibold text-white">{rev.author}</span>
                      <span aria-hidden="true" className="mx-2 text-slate-500">
                        ·
                      </span>
                      <span className="text-slate-400">{rev.role}</span>
                      <span aria-hidden="true" className="mx-2 text-slate-500">
                        /
                      </span>
                      <span className="text-slate-400">{rev.location}</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-purple-300/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => onInspect(featured)}
                      className="flex items-center gap-3.5 text-left cursor-pointer group"
                    >
                      <img
                        src={featured.image}
                        alt={featured.name}
                        referrerPolicy="no-referrer"
                        className="w-16 h-12 object-cover border border-purple-300/20 shrink-0"
                      />
                      <div>
                        <p className="font-display-serif text-sm text-slate-100 group-hover:text-[#edd5a5] transition-colors">
                          {featured.name}
                        </p>
                        <p className="text-xs font-luxury-sans text-[#edd5a5] tabular-nums">
                          {formatPrice(featured.price)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(featured.id)}
                        aria-label={`Wishlist ${featured.name}`}
                        className={`w-9 h-9 flex items-center justify-center border cursor-pointer transition-colors ${
                          isSaved
                            ? 'bg-[#2a1219] border-[#f59784]/60 text-[#f59784]'
                            : 'bg-[#05020d] border-purple-300/20 text-slate-300 hover:text-white'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddToCart(featured)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] text-[11px] font-luxury-sans font-medium tracking-[0.14em] uppercase border cursor-pointer transition-colors whitespace-nowrap ${
                          isAdded
                            ? 'bg-purple-500/25 border-[#edd5a5] text-[#edd5a5]'
                            : 'bg-[#150a2a] hover:bg-[#221244] border-purple-300/30 text-slate-100'
                        }`}
                      >
                        {isAdded ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <ShoppingBag className="w-3.5 h-3.5 text-[#edd5a5]" />
                        )}
                        <span>{isAdded ? 'Added' : 'Add to Cart'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Preserved Collector Review Form */}
          <div className="bg-[#0b061a]/92 border border-purple-300/20 p-6 sm:p-8 max-w-3xl">
            <h4 className="font-display-serif text-lg sm:text-xl font-semibold text-slate-100 uppercase tracking-wide mb-1.5">
              Submit a Collector Impression
            </h4>
            <p className="font-luxury-sans text-xs sm:text-sm text-slate-400 mb-6">
              Own an unexpected object? Share how it lives in your space.
            </p>

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={revAuthor}
                  onChange={(e) => setRevAuthor(e.target.value)}
                  placeholder="Your Name"
                  className="px-3.5 py-2.5 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/20 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#edd5a5]"
                />
                <input
                  type="text"
                  value={revRole}
                  onChange={(e) => setRevRole(e.target.value)}
                  placeholder="Role (e.g. Architect)"
                  className="px-3.5 py-2.5 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/20 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#edd5a5]"
                />
                <input
                  type="text"
                  value={revLocation}
                  onChange={(e) => setRevLocation(e.target.value)}
                  placeholder="City"
                  className="px-3.5 py-2.5 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/20 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#edd5a5]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <select
                  value={revProductId}
                  onChange={(e) => setRevProductId(e.target.value)}
                  aria-label="Featured object"
                  className="px-3.5 py-2.5 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/20 text-slate-100 focus:outline-none focus:border-[#edd5a5]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center justify-between px-3.5 py-2 bg-[#05020d] border border-purple-300/20">
                  <span className="text-xs font-luxury-sans text-slate-400 uppercase tracking-wider">
                    Rating
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRevRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            star <= revRating ? 'text-[#edd5a5] fill-current' : 'text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <textarea
                required
                rows={3}
                value={revQuote}
                onChange={(e) => setRevQuote(e.target.value)}
                placeholder="Describe how your unexpected object fits into your studio or home..."
                className="w-full px-3.5 py-2.5 text-sm font-luxury-sans bg-[#05020d] border border-purple-300/20 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#edd5a5]"
              />

              <div className="flex items-center justify-between gap-4">
                <button
                  type="submit"
                  className="px-6 py-2.5 min-h-[42px] text-xs font-luxury-sans font-medium tracking-[0.18em] uppercase bg-[#1a0d36] hover:bg-[#27144f] border border-[#edd5a5]/50 text-[#edd5a5] cursor-pointer transition-colors"
                >
                  Publish Review
                </button>
                {revSubmitted && (
                  <span className="text-xs font-luxury-sans text-[#edd5a5]">
                    Thank you — your review is now featured above.
                  </span>
                )}
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
