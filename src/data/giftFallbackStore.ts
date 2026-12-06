import type {
  GiftCardId,
  GiftOfferSelection,
} from '../components/GiftExperienceSection';

const STORAGE_KEY = 'uoc_gift_claim_v1';
const CAMPAIGN_EXPIRES_AT = '2026-12-31T23:59:59.000Z';

const CARD_REWARDS: Record<GiftCardId, number> = {
  'champagne-gold': 10,
  'electric-blue': 15,
  'royal-purple': 25,
};

let memorySelection: GiftOfferSelection | null = null;

export function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') ?? '';
  return ct.toLowerCase().includes('application/json');
}

export function getLocalGiftSelection(): GiftOfferSelection | null {
  if (typeof window === 'undefined') return memorySelection;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return memorySelection;
    const parsed = JSON.parse(raw) as Partial<GiftOfferSelection> | null;
    if (
      !parsed ||
      (parsed.cardId !== 'champagne-gold' &&
        parsed.cardId !== 'electric-blue' &&
        parsed.cardId !== 'royal-purple')
    ) {
      return memorySelection;
    }
    const hydrated: GiftOfferSelection = {
      cardId: parsed.cardId,
      revealed: Boolean(parsed.revealed),
      appliedToCart: Boolean(parsed.appliedToCart),
      discountPercent: CARD_REWARDS[parsed.cardId],
      expiresAt: parsed.expiresAt || CAMPAIGN_EXPIRES_AT,
    };
    memorySelection = hydrated;
    return hydrated;
  } catch {
    return memorySelection;
  }
}

function saveLocalGiftSelection(selection: GiftOfferSelection): void {
  memorySelection = selection;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Ignore storage quota / privacy-mode errors; memorySelection remains active
  }
}

export function selectLocalGiftCard(cardId: GiftCardId): {
  selection: GiftOfferSelection;
  conflict: boolean;
} {
  const existing = getLocalGiftSelection();
  if (existing) {
    return {
      selection: existing,
      conflict: existing.cardId !== cardId,
    };
  }
  const fresh: GiftOfferSelection = {
    cardId,
    revealed: false,
    appliedToCart: false,
    discountPercent: CARD_REWARDS[cardId],
    expiresAt: CAMPAIGN_EXPIRES_AT,
  };
  saveLocalGiftSelection(fresh);
  return { selection: fresh, conflict: false };
}

export function revealLocalGiftCard(
  current: GiftOfferSelection | null
): GiftOfferSelection | null {
  const existing = getLocalGiftSelection() ?? current;
  if (!existing) return null;
  const updated: GiftOfferSelection = {
    ...existing,
    revealed: true,
  };
  saveLocalGiftSelection(updated);
  return updated;
}

export function applyLocalGiftOffer(
  current: GiftOfferSelection | null
): GiftOfferSelection | null {
  const existing = getLocalGiftSelection() ?? current;
  if (!existing || !existing.revealed) return null;
  const updated: GiftOfferSelection = {
    ...existing,
    appliedToCart: true,
  };
  saveLocalGiftSelection(updated);
  return updated;
}
