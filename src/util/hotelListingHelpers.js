/**
 * Loop rooms → rates, return the room + rate whose price
 * equals metadata.min_price. Nothing else.
 */
export function getDisplayedRoomOffer(hotel) {
  const minPrice = Number(hotel?.metadata?.min_price);
  if (!hotel?.rooms?.length || !Number.isFinite(minPrice)) return null;

  for (const room of hotel.rooms) {
    for (const rate of room?.rates || []) {
      if (Number(rate?.price) === minPrice) {
        return { room, rate };
      }
    }
  }

  return null;
}

/** Matched rate only (metadata.min_price === rate.price). */
export function getDisplayedRate(hotel) {
  return getDisplayedRoomOffer(hotel)?.rate ?? null;
}

/** Same discount badge rules as HotelCard (>5% with suggested selling price). */
export function getRateDiscountOffer(rate) {
  const discountPct = Number(rate?.discount_details?.discount);
  const suggestedSellingPrice = Number(
    rate?.discount_details?.suggested_selling_price
  );
  const show =
    Number.isFinite(discountPct) &&
    discountPct > 5 &&
    Number.isFinite(suggestedSellingPrice) &&
    suggestedSellingPrice > 0;
  return {
    show,
    discountPct,
    suggestedSellingPrice,
  };
}

export function hotelHasDiscountOffer(hotel) {
  return getRateDiscountOffer(getDisplayedRate(hotel)).show;
}

/**
 * Canonical property type label.
 * "hotel" / "Hotels" / mixed case all collapse to "Hotels".
 */
export function normalizePropertyType(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const key = trimmed.toLowerCase();
  if (key === "hotel" || key === "hotels") return "Hotels";

  return trimmed
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export const GUEST_RATING_OPTIONS = [
  { value: 9, label: "Wonderful: 9+" },
  { value: 8, label: "Very Good: 8+" },
  { value: 7, label: "Good: 7+" },
  { value: 6, label: "Pleasant: 6+" },
];

/** Same wording as Guest rating filter (Wonderful / Very Good / Good / Pleasant). */
export function getGuestScoreLabel(score) {
  if (score >= 9) return "Wonderful";
  if (score >= 8) return "Very Good";
  if (score >= 7) return "Good";
  if (score >= 6) return "Pleasant";
  return "Review score";
}

export function getHotelGuestRating(hotel) {
  const rating = Number(hotel?.metadata?.review_rating);
  return Number.isFinite(rating) && rating > 0 ? rating : null;
}

/** Selected thresholds are OR'd: hotel matches if rating meets any selected minimum. */
export function hotelMatchesGuestRating(hotel, selectedThresholds) {
  if (!Array.isArray(selectedThresholds) || selectedThresholds.length === 0) {
    return true;
  }
  const rating = getHotelGuestRating(hotel);
  if (rating == null) return false;
  return selectedThresholds.some((min) => rating >= Number(min));
}
