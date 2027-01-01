'use client'
import PriceDisplay from '@/components/Currency/PriceDisplay';
import FlightDetail from '@/components/Flights/FlightDetail';
import VehicleDetail from '@/components/Transfer/Listing/VehicleDetail';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import React, { useState, useEffect, useRef } from 'react'
import { FaStar, FaPlane, FaBus } from 'react-icons/fa6';
import { IoLocationSharp } from 'react-icons/io5';
import { GoArrowRight } from 'react-icons/go';
import { FaMoon, FaStarHalfAlt, FaSuitcaseRolling, FaBed, FaUtensils } from 'react-icons/fa';
import ListingEmptyState from '@/components/Loader/ListingEmptyState';
import { notifications } from '@mantine/notifications';
import { usePackageList } from './PackageListingContext';
import { usePackageMode } from '../Store/PackageModeHelper';
import { useHolidayPackageStore } from '../Store/HolidayPackageStore';
import { isProvider } from '@/util/ProviderCodeList';
import { getDisplayedRate, getDisplayedRoomOffer, getGuestScoreLabel, getRateDiscountOffer } from '@/util/hotelListingHelpers';
import '@/components/Hotels/HotelListing/HotelCard.css';
import './HolidayPackageCard.css';

function PackageCardSkeleton() {
  return (
    <div className="col-12 mb-3 px-0">
      <article className="hlc-card hlc-card--skeleton" aria-hidden="true">
        <div className="hlc-card__layout">
          <div className="hlc-card__media">
            <span className="hlc-skel hlc-skel--media"></span>
            <div className="hlc-card__media-badges">
              <span className="hlc-skel hlc-skel--badge"></span>
              <span className="hlc-skel hlc-skel--badge hlc-skel--badge-end"></span>
            </div>
          </div>

          <div className="hlc-card__body">
            <div className="hlc-card__main">
              <div className="hlc-card__intro">
                <h3 className="hlc-card__title">
                  <span className="hlc-skel hlc-skel--title"></span>
                </h3>
                <p className="hlc-card__location">
                  <span className="hlc-skel hlc-skel--address"></span>
                </p>
                <div className="hlc-card__inclusions">
                  <span className="hlc-skel hlc-skel--inclusion"></span>
                  <span className="hlc-skel hlc-skel--inclusion"></span>
                </div>
              </div>
              <div className="hlc-card__chips">
                <span className="hlc-skel hlc-skel--chip"></span>
                <span className="hlc-skel hlc-skel--chip"></span>
                <span className="hlc-skel hlc-skel--chip"></span>
                <span className="hlc-skel hlc-skel--chip"></span>
              </div>
            </div>

            <div className="hlc-card__aside">
              <div className="hlc-card__rating">
                <span className="hlc-skel hlc-skel--stars"></span>
              </div>
              <div className="hlc-card__price">
                <span className="hlc-skel hlc-skel--nightly"></span>
                <span className="hlc-skel hlc-skel--total"></span>
                <span className="hlc-skel hlc-skel--note"></span>
              </div>
              <span className="hlc-skel hlc-skel--services"></span>
              <span className="hlc-skel hlc-skel--cta"></span>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

export default function HolidayPackageCard({ isLoading }) {
  const router = useRouter();
  const [imgFallbacks, setImgFallbacks] = useState({});
  const [hotelDetails, setHotelDetails] = useState({});
  const [loadingPackageId, setLoadingPackageId] = useState(null);
  const [selectedFlight, setSelectedFlight] = useState(null);
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  const fetchedRef = useRef(new Set());
  const { packages, totalPackages } = usePackageList();
  const {
    handlePackageData,
    handleHotelSelection,
    handleFlightSelection,
    handleTransferSelection,
    addSelectedPackageToCart,
    isServiceSelected,
  } = usePackageMode();
  const { packageConfig } = useHolidayPackageStore();
  const hotelDates = packageConfig?.searchData?.hotel?.dates;
  const checkIn = hotelDates?.checkIn || hotelDates?.check_in || packageConfig?.searchData?.dates?.checkIn;
  const checkOut = hotelDates?.checkOut || hotelDates?.check_out || packageConfig?.searchData?.dates?.checkOut;

  const hasFlightData = (flight) =>
    Boolean(
      flight &&
        (Array.isArray(flight.segments)
          ? flight.segments.length > 0
          : flight.id || flight.pricing || flight.provider),
    );

  const hasTransferData = (transfer) =>
    Boolean(
      transfer &&
        (transfer.id ||
          transfer.vehicle ||
          transfer.pricing ||
          transfer.provider ||
          transfer.transfer_id),
    );

  useEffect(() => {
    if (!packages || packages.length === 0) return;

    packages.forEach((pkg) => {
      const hotel = pkg.hotel;
      if (!hotel?.id || !hotel?.provider) return;
      if (fetchedRef.current.has(hotel.id)) return;

      fetchedRef.current.add(hotel.id);

      fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/hotel/basic/details`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: hotel.provider,
          hotelId: hotel.id,
          checkIn,
          checkOut,
        }),
      })
        .then((res) => res.json())
        .then((res) => {
          setHotelDetails((prev) => ({
            ...prev,
            [hotel.id]: {
              image:
                Array.isArray(res.data?.main_images) && res.data.main_images.length > 0
                  ? res.data.main_images[0].url || ''
                  : '',
              address: res.data?.address || '',
              facilities: res.data?.facilities || [],
            },
          }));
        })
        .catch((err) => console.error('Error fetching hotel details:', err));
    });
  }, [packages]);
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

  const handleImageError = (packageId) => {
    setImgFallbacks(prev => ({ ...prev, [packageId]: true }));
  };

  const makingSlug = (name) => {
    return name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');
  };
  const displayStars = (stars) => {
    if (!stars) {
      return <span className="hlc-card__rating-label hlc-card__rating-label--muted">No Rating</span>;
    }

    // Check if value is purely numeric (including decimals)
    const isPureNumber = /^\d+(\.\d+)?$/.test(stars);

    if (isPureNumber) {
      const numStars = parseFloat(stars);

      return (
        <>
          {Array(Math.floor(numStars))
            .fill(0)
            .map((_, i) => (
              <FaStar key={i} className="hlc-card__star" />
            ))}

          {numStars % 1 >= 0.5 && (
            <FaStarHalfAlt className="hlc-card__star" />
          )}
        </>
      );
    }

    // If not numeric (like '4LUX'), show as it is
    return <span className="hlc-card__rating-label">{stars}</span>;
  };

  const formatReviewCount = (count) => {
    const n = Number(count);
    if (!Number.isFinite(n) || n <= 0) return null;
    return n.toLocaleString();
  };

  const getMealLabel = (boardName) => {
    const board = String(boardName || '').trim();
    if (!board) return '';
    return board === board.toUpperCase() && board.length > 2
      ? board.charAt(0) + board.slice(1).toLowerCase()
      : board;
  };
  const SetPackageData = async (pkg, e) => {
    e.preventDefault();
    if (loadingPackageId === pkg.package_id) return;

    const hotel = pkg.hotel;
    if (!hotel?.id && !hotel?.hotel_code) return;

    const detailHref = `/hotels/${makingSlug(hotel?.name)}?packageId=${pkg.package_id}&id=${hotel?.id}&code=${encodeURIComponent(hotel.provider || '')}&packageMode=true`;

    setLoadingPackageId(pkg.package_id);
    try {
      handlePackageData(pkg, false);
      await handleHotelSelection(pkg.hotel, pkg.hotel.rooms, false);
      if (isServiceSelected('flight') && pkg.flight) {
        await handleFlightSelection(pkg.flight, false);
      }
      if (isServiceSelected('transfer') && pkg.transfer) {
        await handleTransferSelection(pkg.transfer, false);
      }
      await addSelectedPackageToCart();
      router.push(detailHref);
    } catch (err) {
      console.error('Package cart error:', err);
      notifications.show({
        title: 'Cart Error',
        message: err?.message || 'Failed to add package to cart. Please try again.',
        color: 'red',
      });
      setLoadingPackageId(null);
    }
  };
  if (totalPackages === 0 && !isLoading) {
    return (
      <div className="container hotel-card hotel-listing-ui holiday-package-ui">
        <ListingEmptyState
          icon={<FaSuitcaseRolling />}
          title="No packages found"
          message="We could not find any holiday packages for the selected criteria. Try adjusting your search, or go back home to start a new one."
        />
      </div>
    );
  };

  return (
    <div className="container hotel-card hotel-listing-ui holiday-package-ui">
      <div className="row" id='top_package' aria-busy={isLoading} aria-live="polite">
        {packages.map((pkg, index) => {
          const hotel = pkg.hotel;
          const flight = hasFlightData(pkg.flight) ? pkg.flight : null;
          const transfer = hasTransferData(pkg.transfer) ? pkg.transfer : null;
          const detail = hotelDetails[hotel?.id];
          const mainImage = detail?.image || hotel?.images?.[0] || '/images/hotelloadimg.jpg';
          const displayFacilities = detail?.facilities?.length > 0 ? detail.facilities : hotel?.facilities;
          const displayAddress = detail?.address || '';
          const totalNights = pkg.total_nights || 1;
          const isCustomProvider = isProvider(hotel, 'custom');
          const displayedRate = getDisplayedRate(hotel);
          const matchedOffer = getDisplayedRoomOffer(hotel);
          const { show: showDiscountOffer, discountPct } = getRateDiscountOffer(displayedRate);
          const roomName = matchedOffer?.room?.name || hotel?.rooms?.[0]?.name || '';
          const mealLabel = getMealLabel(displayedRate?.board_name || hotel?.rooms?.[0]?.rates?.[0]?.board_name);
          const reviewRating = Number(hotel?.metadata?.review_rating);
          const reviewCountLabel = formatReviewCount(hotel?.metadata?.review_count);
          const hasGuestScore = Number.isFinite(reviewRating) && reviewRating > 0;
          const guestScoreLabel = hasGuestScore ? getGuestScoreLabel(reviewRating) : null;
          const guestScoreDisplay = hasGuestScore
            ? (Number.isInteger(reviewRating) ? String(reviewRating) : reviewRating.toFixed(1))
            : null;
          const servicesLabel = [
            hotel && 'Stay',
            flight && 'Flight',
            transfer && 'Transfer',
          ]
            .filter(Boolean)
            .join(' + ');

          return (
            <div key={pkg.package_id || index} className="col-12 mb-3 px-0">
              <article className="hlc-card">
                <div className="hlc-card__layout">
                  <div className="hlc-card__media">
                    <Image
                      src={
                        imgFallbacks[pkg.package_id]
                          ? '/images/hotelloadimg.jpg'
                          : normalizeImageSrc(mainImage)
                      }
                      width={420}
                      height={280}
                      className="hlc-card__img"
                      alt={hotel?.name || 'Hotel'}
                      quality={100}
                      placeholder="blur"
                      blurDataURL="/images/hotelloadimg.jpg"
                      onError={() => handleImageError(pkg.package_id)}
                      unoptimized={true}
                    />
                    <div className="hlc-card__media-badges">
                      <div className="hlc-card__media-left">
                        {showDiscountOffer && (
                          <span className="hlc-card__discount rounded-5">
                            {Math.round(discountPct)}% off
                          </span>
                        )}
                        {isCustomProvider && (
                          <span className="hlc-card__badge hlc-card__badge--brand">AL</span>
                        )}
                      </div>
                      <div className="hlc-card__media-right">
                        <span className="hlc-card__badge hlc-card__badge--rooms">
                          <FaMoon className="me-1" aria-hidden="true" />
                          {totalNights} {totalNights > 1 ? 'Nights' : 'Night'}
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

                        <h3 className="hlc-card__title">{hotel?.name}</h3>

                        {displayAddress ? (
                          <p className="hlc-card__location">
                            <IoLocationSharp aria-hidden="true" />
                            <span>{displayAddress}</span>
                          </p>
                        ) : (
                          <p className="hlc-card__location placeholder-glow">
                            <IoLocationSharp aria-hidden="true" />
                            <span className="placeholder rounded col-6"></span>
                          </p>
                        )}

                        {(flight || transfer) && (
                          <div className="hlc-card__inclusions">
                            {flight && (
                              <button
                                type="button"
                                className="hlc-card__inclusion"
                                onClick={() => setSelectedFlight(flight)}
                                aria-label="View flight details"
                              >
                                <FaPlane aria-hidden="true" />
                                <span>Flight included</span>
                              </button>
                            )}
                            {transfer && (
                              <button
                                type="button"
                                className="hlc-card__inclusion"
                                onClick={() => setSelectedTransfer(transfer)}
                                aria-label="View transfer details"
                              >
                                <FaBus aria-hidden="true" />
                                <span>Transfer included</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="hlc-card__chips">
                        {roomName ? (
                          <span className="hlc-card__chip rounded-5" title={roomName}>
                            <FaBed aria-hidden="true" />
                            <span className="hlc-card__chip-text">{roomName}</span>
                          </span>
                        ) : null}

                        {mealLabel ? (
                          <span className="hlc-card__chip rounded-5">
                            <FaUtensils aria-hidden="true" />
                            <span className="hlc-card__chip-text">{mealLabel}</span>
                          </span>
                        ) : null}

                        {displayFacilities && displayFacilities.length > 0 ? (
                          displayFacilities.slice(0, 5).map((facility, i) => (
                            <span key={i} className="hlc-card__chip rounded-5" title={facility}>
                              <span className="hlc-card__chip-text">{facility}</span>
                            </span>
                          ))
                        ) : (
                          <>
                            <span className="hlc-card__chip rounded-5 placeholder-glow">
                              <span className="placeholder rounded col-8"></span>
                            </span>
                            <span className="hlc-card__chip rounded-5 placeholder-glow">
                              <span className="placeholder rounded col-6"></span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="hlc-card__aside">
                      <div className="hlc-card__rating">
                        {displayStars(hotel?.metadata?.stars)}
                      </div>
                      <div className="hlc-card__price">
                        <p className="hlc-card__price-unit">
                          <PriceDisplay price={pkg.price_per_person} currency={pkg.currency} />
                          <span> per person</span>
                        </p>
                        <p className="hlc-card__price-main">
                          <PriceDisplay price={pkg.total_price} currency={pkg.currency} />
                        </p>
                        <p className="hlc-card__price-note">VAT and Taxes included</p>
                      </div>

                      {servicesLabel && (
                        <p className="hlc-card__services">{servicesLabel}</p>
                      )}
                      <button
                        type="button"
                        onClick={(e) => SetPackageData(pkg, e)}
                        className={`hlc-card__cta${loadingPackageId === pkg.package_id ? ' hlc-card__cta--loading' : ''}`}
                        aria-busy={loadingPackageId === pkg.package_id}
                        disabled={loadingPackageId === pkg.package_id}
                      >
                        {loadingPackageId === pkg.package_id ? (
                          <>
                            <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                            Loading...
                          </>
                        ) : (
                          <>
                            View Detail <GoArrowRight />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          );
        })}
        {isLoading && (
          <>
            <PackageCardSkeleton />
            <PackageCardSkeleton />
            {packages.length === 0 && (
              <>
                <PackageCardSkeleton />
                <PackageCardSkeleton />
              </>
            )}
          </>
        )}
      </div>

      <FlightDetail
        flightdata={selectedFlight}
        hideTrigger
        showFlights={!!selectedFlight}
        onClose={() => setSelectedFlight(null)}
      />

      <VehicleDetail
        showModal={!!selectedTransfer}
        handleCloseModal={() => setSelectedTransfer(null)}
        selectedTransferDetail={selectedTransfer}
        type="checkout"
      />
    </div>
  )
}
