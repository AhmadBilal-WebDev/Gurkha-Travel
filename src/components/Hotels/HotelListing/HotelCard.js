'use client'
import PriceDisplay from '@/components/Currency/PriceDisplay';
import Image from 'next/image';
import Link from 'next/link';
import React, { useState } from 'react'
import { IoLocationSharp } from 'react-icons/io5';
import { MdInfoOutline, MdOutlineGpsFixed } from 'react-icons/md';
import { useHotelList } from './HotelListingContext';
import { useSearchParams } from "next/navigation";
import moment from 'moment';
import { FaCheck, FaStar, FaUtensils, FaBed, FaUserFriends } from 'react-icons/fa';
import ListingEmptyState from '@/components/Loader/ListingEmptyState';
import './HotelCard.css';
import { useQuery } from '@tanstack/react-query';
import { Tooltip } from '@mantine/core';
import { isProvider } from '@/util/ProviderCodeList';
import {
  getDisplayedRoomOffer,
  getGuestScoreLabel,
} from '@/util/hotelListingHelpers';
import { BiRightArrow } from 'react-icons/bi';
import { GoArrowRight } from 'react-icons/go';

const rateHasFreeCancellation = (rate) => {
  const policies = rate?.cancellation_policies;
  if (!Array.isArray(policies) || policies.length === 0) return false;

  const now = moment.utc();
  return policies.every(
    (policy) => policy?.from && moment.utc(policy.from).isAfter(now)
  );
};

const getMealLabel = (boardName) => {
  const board = String(boardName || '').trim();
  return board || 'No meals';
};

const getSearchRooms = () => {
  if (typeof window === 'undefined') return [];
  try {
    const rooms = JSON.parse(localStorage.getItem('searchRoomSelection') || '[]');
    return Array.isArray(rooms) ? rooms : [];
  } catch {
    return [];
  }
};

const getSearchPartySummary = () => {
  const rooms = getSearchRooms();
  if (rooms.length === 0) {
    return { roomCount: 0, adults: 0, children: 0, guests: 0 };
  }
  const adults = rooms.reduce((sum, room) => sum + Number(room?.adults || 0), 0);
  const children = rooms.reduce(
    (sum, room) => sum + (Array.isArray(room?.children) ? room.children.length : Number(room?.children || 0)),
    0
  );
  return {
    roomCount: rooms.length,
    adults,
    children,
    guests: adults + children,
  };
};

const formatRoomOccupancySuffix = (adults, childrenCount) => {
  const parts = [];
  const a = Number(adults) || 0;
  const c = Number(childrenCount) || 0;
  if (a > 0) parts.push(`${a} adult${a !== 1 ? 's' : ''}`);
  if (c > 0) parts.push(`${c} child${c !== 1 ? 'ren' : ''}`);
  return parts.length ? ` for ${parts.join(' and ')}` : '';
};

const buildRoomBreakdownLines = (roomName, roomCount, rate, searchRooms = []) => {
  const name = String(roomName || 'Room').trim() || 'Room';
  const count = Math.max(1, Number(roomCount) || 1);
  const rateAdults = Number(rate?.adults) || 0;
  const rateChildren = Number(rate?.children) || 0;

  return Array.from({ length: count }, (_, index) => {
    const searchRoom = searchRooms[index];
    if (searchRoom) {
      const adults = Number(searchRoom?.adults) || 0;
      const children = Array.isArray(searchRoom?.children)
        ? searchRoom.children.length
        : Number(searchRoom?.children || 0);
      return `${name}${formatRoomOccupancySuffix(adults, children)}`;
    }
    // Same room repeated; split occupancy evenly when search rooms are unavailable
    if (count > 1 && (rateAdults > 0 || rateChildren > 0) && searchRooms.length === 0) {
      const adultsPer = Math.floor(rateAdults / count) + (index < rateAdults % count ? 1 : 0);
      const childrenPer = Math.floor(rateChildren / count) + (index < rateChildren % count ? 1 : 0);
      return `${name}${formatRoomOccupancySuffix(adultsPer, childrenPer)}`;
    }
    return `${name}${formatRoomOccupancySuffix(rateAdults, rateChildren)}`;
  });
};

const normalizeImageSrc = (raw) => {
  if (!raw) return '/images/hotelloadimg.jpg';
  if (raw.startsWith('data:') || raw.startsWith('/')) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('//')) {
    if (typeof window !== 'undefined') return window.location.protocol + raw;
    return 'https:' + raw;
  }
  return 'http://' + raw.replace(/^\/+/, '');
};

const makingSlug = (name) => {
  return name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');
};

const formatReviewCount = (count) => {
  const n = Number(count);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n.toLocaleString();
};

function useHotelBasicDetail(item, check_in, check_out) {
  return useQuery({
    queryKey: ['hotelDetail', item.id, item.provider, check_in, check_out],
    queryFn: async () => {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/hotel/basic/details`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: item.provider,
            hotelId: item.id,
            checkIn: check_in,
            checkOut: check_out,
          }),
        }
      );
      const res = await response.json();
      return {
        images:
          Array.isArray(res.data.main_images) && res.data.main_images.length > 0
            ? res.data.main_images[0].url || ''
            : '',
        address: res.data.address || '',
        facilities: res.data.facilities || [],
      };
    },
    enabled: !!item.id && !!check_in && !!check_out,
    cacheTime: 20 * 60 * 1000,
    staleTime: 20 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
}

function setHotelRoomsData(hotel) {
  if (hotel?.rooms) {
    localStorage.setItem('roomSelection', JSON.stringify(hotel.rooms));
  }
}

function HotelCardItem({ item, check_in, check_out, daysDiff, partySummary }) {
  const [imgFallback, setImgFallback] = useState(false);
  const { data: detail } = useHotelBasicDetail(item, check_in, check_out);
  const { showDistance, distanceCache, distanceLandmarkLabel } = useHotelList();
  const dist = showDistance ? distanceCache?.[item?.id] : null;
  const nights = Math.max(1, Number(daysDiff) || 1);

  const starCount = item?.metadata?.stars && !isNaN(item.metadata.stars)
    ? Math.round(Number(item.metadata.stars))
    : 0;
  // Only room + rate where rate.price === metadata.min_price
  const matched = getDisplayedRoomOffer(item);

  const room = matched?.room;
  const rate = matched?.rate;
  const displayedRoomName = room?.name || '';
  const mealLabel = getMealLabel(rate?.board_name);
  const showFreeCancellation = rateHasFreeCancellation(rate);
  const discountPct = Number(rate?.discount_details?.discount);
  const suggestedSellingPrice = Number(rate?.discount_details?.suggested_selling_price);
  const showDiscountOffer =
    Number.isFinite(discountPct) &&
    discountPct > 5 &&
    Number.isFinite(suggestedSellingPrice) &&
    suggestedSellingPrice > 0;
  const totalPrice = Number(rate?.price) || 0;
  const priceCurrency = rate?.currency || item?.metadata?.currency;
  const nightlyPrice = nights > 0 ? totalPrice / nights : totalPrice;
  const rateAdults = Number(rate?.adults) || 0;
  const rateChildren = Number(rate?.children) || 0;
  const roomCount = Math.max(
    1,
    Number(rate?.rooms_count ?? rate?.metadata?.rooms_count ?? rate?.rooms) ||
    partySummary.roomCount ||
    1
  );
  const occupancyParts = [];
  if (rateAdults > 0) occupancyParts.push(`${rateAdults} adult${rateAdults !== 1 ? 's' : ''}`);
  if (rateChildren > 0) occupancyParts.push(`${rateChildren} child${rateChildren !== 1 ? 'ren' : ''}`);
  const adultsLabel = occupancyParts.length
    ? occupancyParts.join(', ')
    : rateAdults + rateChildren > 0
      ? `${rateAdults + rateChildren} guest${rateAdults + rateChildren !== 1 ? 's' : ''}`
      : '';
  const roomBreakdownLines =
    roomCount > 1
      ? buildRoomBreakdownLines(displayedRoomName, roomCount, rate, getSearchRooms())
      : [];
  const reviewRating = Number(item?.metadata?.review_rating);
  const reviewCountLabel = formatReviewCount(item?.metadata?.review_count);
  const hasGuestScore = Number.isFinite(reviewRating) && reviewRating > 0;
  const guestScoreLabel = hasGuestScore ? getGuestScoreLabel(reviewRating) : null;
  const guestScoreDisplay = hasGuestScore
    ? (Number.isInteger(reviewRating) ? String(reviewRating) : reviewRating.toFixed(1))
    : null;

  const roomChipLabel = displayedRoomName
    ? `${roomCount > 1 ? `${roomCount} × ` : ''}${displayedRoomName}`
    : `${roomCount} room${roomCount !== 1 ? 's' : ''}`;

  return (
    <div className="col-12 mb-3 px-0">
      <article className="hlc-card">
        <div className="hlc-card__layout">
          <div className="hlc-card__media">
            <Image
              src={
                imgFallback
                  ? '/images/hotelloadimg.jpg'
                  : normalizeImageSrc(detail?.images || '/images/hotelloadimg.jpg')
              }
              width={420}
              height={280}
              className="hlc-card__img"
              alt={item.name}
              quality={100}
              placeholder="blur"
              blurDataURL="/images/hotelloadimg.jpg"
              onError={() => setImgFallback(true)}
              unoptimized={true}
            />
            <div className="hlc-card__media-badges">
              <div className="hlc-card__media-left">
                {showDiscountOffer && (
                  <span className="hlc-card__discount rounded-5">
                    {Math.round(discountPct)}% off
                  </span>
                )}
                {isProvider(item, 'custom') && (
                  <span className="hlc-card__badge hlc-card__badge--brand">AL</span>
                )}
              </div>
              <div className="hlc-card__media-right">
                <span className="hlc-card__badge hlc-card__badge--rooms">
                  {item?.rooms.length} {item?.rooms.length > 1 ? 'Rooms Left' : 'Room Left'}
                </span>
              </div>
            </div>
          </div>

          <div className="hlc-card__body">
            <div className="hlc-card__main">
              <div className="hlc-card__intro">
                {hasGuestScore && (
                  <div className="hlc-card__meta">
                    <div className="hlc-card__guest-score" aria-label={`${guestScoreLabel} ${guestScoreDisplay}`}>
                      <span className="hlc-card__guest-score-label">{guestScoreLabel}</span>
                      {reviewCountLabel && (
                        <span className="hlc-card__guest-score-count">{reviewCountLabel} reviews</span>
                      )}
                      <span className="hlc-card__guest-score-badge">{guestScoreDisplay}</span>
                    </div>
                  </div>
                )}

                <h3 className="hlc-card__title">{item.name}</h3>

                {detail ? (
                  <p className="hlc-card__location">
                    <IoLocationSharp aria-hidden="true" />
                    <span>{detail.address || 'Address not available'}</span>
                  </p>
                ) : (
                  <p className="hlc-card__location placeholder-glow">
                    <IoLocationSharp aria-hidden="true" />
                    <span className="placeholder rounded col-6"></span>
                  </p>
                )}

                {showDistance && (
                  dist?.loading ? (
                    <span className="hlc-card__distance hlc-card__distance--loading" aria-hidden="true" />
                  ) : dist && !dist.error && dist.distance ? (
                    <p className="hlc-card__distance">
                      <MdOutlineGpsFixed aria-hidden="true" />
                      <span>{dist.distance} {distanceLandmarkLabel}</span>
                    </p>
                  ) : null
                )}
              </div>

              <div className="hlc-card__chips ">
                <span className="hlc-card__chip rounded-5" title={roomChipLabel}>
                  <FaBed aria-hidden="true" />
                  <span className="hlc-card__chip-text">{roomChipLabel}</span>
                  {roomCount > 1 && displayedRoomName && (
                    <Tooltip
                      withArrow
                      multiline
                      position="bottom-start"
                      offset={8}
                      openDelay={80}
                      closeDelay={80}
                      classNames={{
                        tooltip: 'htc-card__rooms-tooltip',
                        arrow: 'htc-card__rooms-tooltip-arrow',
                      }}
                      label={
                        <div className="htc-card__rooms-tooltip-body">
                          <div className="htc-card__rooms-tooltip-title">Rooms</div>
                          <ul className="htc-card__rooms-tooltip-list">
                            {roomBreakdownLines.map((line, idx) => (
                              <li key={`${line}-${idx}`}>{line}</li>
                            ))}
                          </ul>
                          <p className="htc-card__rooms-tooltip-note">
                            Partial cancellation of the booking is not guaranteed.
                          </p>
                        </div>
                      }
                    >
                      <button
                        type="button"
                        className="hlc-card__rooms-info"
                        aria-label="View room breakdown"
                        onClick={(e) => e.preventDefault()}
                      >
                        <MdInfoOutline size={15} aria-hidden="true" />
                      </button>
                    </Tooltip>
                  )}
                </span>

                <span className="hlc-card__chip rounded-5">
                  <FaUtensils aria-hidden="true" />
                  <span className="hlc-card__chip-text">
                    {mealLabel === mealLabel.toUpperCase() && mealLabel.length > 2
                      ? mealLabel.charAt(0) + mealLabel.slice(1).toLowerCase()
                      : mealLabel}
                  </span>
                </span>

                {adultsLabel && (
                  <span className="hlc-card__chip rounded-5">
                    <FaUserFriends aria-hidden="true" />
                    <span className="hlc-card__chip-text">{adultsLabel}</span>
                  </span>
                )}

                {showFreeCancellation ? (
                  <span className="hlc-card__chip rounded-5">
                    <FaCheck aria-hidden="true" />
                    <span className="hlc-card__chip-text">Free cancellation</span>
                  </span>
                ) : (
                  <span className="hlc-card__chip rounded-5">
                    <span className="hlc-card__chip-text">Non-refundable</span>
                  </span>
                )}
              </div>
            </div>

            <div className="hlc-card__aside">
              <div className="hlc-card__rating">
                {starCount > 0 ? (
                  <>
                    {Array(starCount).fill(0).map((_, i) => (
                      <FaStar key={i} className="hlc-card__star" />
                    ))}
                  </>
                ) : item?.metadata?.stars ? (
                  <span className="hlc-card__rating-label">{item.metadata.stars === '0' ? 'No Rating' : item.metadata.stars}</span>
                ) : (
                  <span className="hlc-card__rating-label hlc-card__rating-label--muted">No Rating</span>
                )}
              </div>
              <div className="hlc-card__price">
                {showDiscountOffer && (
                  <span className="hlc-card__price-strike">
                    <PriceDisplay
                      price={suggestedSellingPrice}
                      currency={priceCurrency}
                    />
                  </span>
                )}
                <p className="hlc-card__price-unit">
                  <PriceDisplay price={nightlyPrice} currency={priceCurrency} />
                  <span> per night</span>
                </p>
                <p className="hlc-card__price-main">
                  <PriceDisplay price={totalPrice} currency={priceCurrency} />
                  {/* <span className="hlc-card__price-nights">
                    {nights} night{nights !== 1 ? 's' : ''}
                  </span> */}
                </p>
                <p className="hlc-card__price-note">
                  {nights} night{nights !== 1 ? 's' : ''} VAT & taxes included
                </p>
              </div>

              <Link
                target="_blank"
                onClick={() => setHotelRoomsData(item)}
                href={`/hotels/${makingSlug(item.name)}?id=${item.id}&code=${encodeURIComponent(item.provider || '')}`}
                className="hlc-card__cta"
              >
                See rooms <GoArrowRight />
              </Link>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

export default function HotelCard({ isLoading }) {
  const searchParams = useSearchParams();
  const { hotels } = useHotelList();
  const check_in = searchParams.get("checkIn");
  const check_out = searchParams.get("checkOut");
  const daysDiff = moment(check_out).diff(moment(check_in), 'days');
  const partySummary = getSearchPartySummary();

  return (
    <div className="container hotel-card hotel-listing-ui">
      {hotels.length === 0 && isLoading === false && (
        <ListingEmptyState
          icon={<FaBed />}
          title="No hotels found"
          message="We could not find any hotels for the selected dates and filters. Try adjusting your search, or go back home to start a new one."
        />
      )}
      <div className="row" id='top_hotel'>
        {hotels.map((item, index) => (
          <HotelCardItem
            key={`${item.provider}-${item.id}` || index}
            item={item}
            check_in={check_in}
            check_out={check_out}
            daysDiff={daysDiff}
            partySummary={partySummary}
          />
        ))}
      </div>
    </div>
  );
}
