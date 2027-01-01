'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Modal } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import moment from 'moment';
import Image from 'next/image';
import { FaArrowRight, FaCheck, FaCheckCircle, FaChevronLeft, FaChevronRight, FaPlane, FaTimesCircle, FaUser } from 'react-icons/fa';
import { IoClose, IoInformationCircleOutline } from 'react-icons/io5';
import { LuPlane } from 'react-icons/lu';
import { Navigation } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import airline from '@/util/airlines.json';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import {
  getFareOptionLabel,
  getFlightPolicySummary,
  getFlightPriceSummary,
  getIncludedBaggageSummary,
  getPassengerLabel,
  groupSegments,
} from './Checkout/flightHelpers';
import FlightDetail from './FlightDetail';
import styles from './FareOptionsModal.module.css';

function getLegDurationLabel(segments = []) {
  const totalMinutes = segments.reduce((acc, seg, idx) => {
    let time = acc + Number(seg?.duration || 0);
    const nextSeg = segments[idx + 1];
    if (nextSeg) {
      time += moment(nextSeg.departure?.datetime).diff(moment(seg.arrival?.datetime), 'minutes');
    }
    return time;
  }, 0);

  if (!totalMinutes || totalMinutes < 0) return '';
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`;
}

function getStopsLabel(segments = []) {
  if (!segments.length) return '';
  if (segments.length === 1 && Number(segments[0]?.stops || 0) === 0) return 'Direct';
  const stops = segments.length - 1;
  return `${stops} ${stops === 1 ? 'stop' : 'stops'}`;
}

function FareSummaryLegRow({ leg, index, showDetails, onViewDetails }) {
  const segments = leg?.segments || [];
  const firstSegment = segments[0];
  const lastSegment = segments[segments.length - 1];
  if (!firstSegment || !lastSegment) return null;

  const airlineData = airline.find((a) => a.iata === firstSegment?.airline?.code);
  const logoSrc = firstSegment?.airline?.logo_url || airlineData?.logo;
  const airlineName = firstSegment.airline?.name || airlineData?.name || firstSegment.airline?.code || 'Airline';
  const flightCode = firstSegment.flight_number
    ? `${firstSegment.airline?.code || ''}${firstSegment.flight_number}`
    : '';
  const durationLabel = getLegDurationLabel(segments);
  const stopsLabel = getStopsLabel(segments);
  const dayDiff = moment(lastSegment.arrival?.datetime).startOf('day').diff(
    moment(firstSegment.departure?.datetime).startOf('day'),
    'days'
  );
  const depTime = moment(firstSegment.departure?.datetime).format('HH:mm');
  const arrTime = moment(lastSegment.arrival?.datetime).format('HH:mm');
  const depCode = firstSegment.departure?.airport_code || '';
  const arrCode = lastSegment.arrival?.airport_code || '';
  const legLabel = leg?.label || (index === 0 ? 'Departure' : index === 1 ? 'Return' : `Flight ${index + 1}`);

  return (
    <div className={styles.fareSummaryLeg}>
      <div className={styles.fareSummaryAirline}>
        {logoSrc ? (
          <Image
            src={logoSrc}
            alt={firstSegment.airline?.code || 'Airline'}
            width={38}
            height={38}
            className={styles.fareSummaryAirlineLogo}
          />
        ) : (
          <span className={styles.fareSummaryAirlineFallback}>
            <FaPlane size={14} />
          </span>
        )}
        <div className={styles.fareSummaryAirlineText}>
          <strong>{airlineName}</strong>
          {flightCode ? <span>{flightCode}</span> : null}
        </div>
      </div>

      <div className={styles.fareSummaryRoute}>
        <div className={styles.fareSummaryTime}>
          <strong>{depTime} {depCode}</strong>
        </div>
        <div className={styles.fareSummaryMid}>
          {durationLabel ? <span className={styles.fareSummaryDuration}>{durationLabel}</span> : null}
          <div className={styles.fareSummaryLine}>
            <i />
            <LuPlane aria-hidden="true" />
            <i />
          </div>
          {stopsLabel ? <span className={styles.fareSummaryStops}>{stopsLabel}</span> : null}
        </div>
        <div className={styles.fareSummaryTime}>
          <strong>
            {arrTime}
            {dayDiff > 0 ? <sup className={styles.dayOffset}>+{dayDiff}</sup> : null} {arrCode}
          </strong>
        </div>
      </div>

      <div className={styles.fareSummaryMeta}>
        <span>{legLabel}</span>
        <strong>{moment(firstSegment.departure?.datetime).format('ddd D MMM')}</strong>
      </div>

      {showDetails ? (
        <button
          type="button"
          className={styles.fareSummaryDetailsBtn}
          onClick={onViewDetails}
        >
          <IoInformationCircleOutline size={16} aria-hidden />
          Full details
        </button>
      ) : null}
    </div>
  );
}

function FareJourneySummary({ legs = [], onViewDetails }) {
  const validLegs = (legs || []).filter((leg) => leg?.segments?.length);
  if (!validLegs.length) return null;

  const isRoundTrip = validLegs.length === 2;
  const isMultiCity = validLegs.length > 2;

  return (
    <div className={styles.fareSummaryWrap}>
      <div className={styles.fareSummaryCard}>
        {validLegs.length > 1 ? (
          <div className={styles.fareSummaryTripChip}>
            {isRoundTrip ? 'Round trip' : isMultiCity ? 'Multi-city' : 'Itinerary'}
            <span>
              {validLegs.length} flight{validLegs.length === 1 ? '' : 's'}
            </span>
          </div>
        ) : null}

        {validLegs.map((leg, index) => (
          <FareSummaryLegRow
            key={`${leg?.label || 'leg'}-${index}`}
            leg={leg}
            index={index}
            showDetails={index === 0}
            onViewDetails={onViewDetails}
          />
        ))}
      </div>
    </div>
  );
}

function getPolicyLine(policy, kind) {
  if (!policy) return null;
  const allowed = kind === 'refund' ? policy.refundAllowed : policy.changeAllowed;
  const free = kind === 'refund' ? policy.refundFree : policy.changeFree;
  const hasPolicy = kind === 'refund' ? policy.hasRefundPolicy : policy.hasChangePolicy;
  if (!hasPolicy) return null;

  if (!allowed) {
    return {
      tone: 'no',
      text: kind === 'refund' ? 'Refund: Non-refundable' : 'Change: Not permitted',
    };
  }

  if (free) {
    return {
      tone: 'yes',
      text: kind === 'refund' ? 'Refund: Free' : 'Change: Free',
    };
  }

  return {
    tone: 'warn',
    text: kind === 'refund' ? 'Refund: Fee applies' : 'Change: Fee applies',
  };
}

function FareOptionCard({ flight, selected, onSelect, onMoreInfo, baseAverage }) {
  const label = getFareOptionLabel(flight);
  const baggage = getIncludedBaggageSummary(flight);
  const { averageAmount, currency } = getFlightPriceSummary(flight);
  const policy = getFlightPolicySummary(flight);
  const refundLine = getPolicyLine(policy, 'refund');
  const changeLine = getPolicyLine(policy, 'change');
  const delta = Number((averageAmount - baseAverage).toFixed(2));

  return (
    <button
      type="button"
      className={`${styles.fareOptionCard}${selected ? ` ${styles.fareOptionCardSelected}` : ''}`}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <div className={styles.fareOptionHeader}>
        <span className={styles.fareOptionTag}>{label}</span>
        {selected ? (
          <span className={styles.fareOptionSelectedMark} aria-hidden>
            <FaCheck size={11} />
          </span>
        ) : (
          <span className={styles.fareOptionRadio} aria-hidden />
        )}
      </div>

      <div className={styles.fareOptionPriceBlock}>
        <span className={styles.fareOptionAvgLabel}>Per passenger</span>
        <div className={styles.fareOptionPrice}>
          <PriceDisplay price={averageAmount} currency={currency} />
        </div>
        <span className={styles.fareOptionPriceNote}>
          {delta > 0 ? (
            <>
              +<PriceDisplay price={delta} currency={currency} /> on the base fare
            </>
          ) : (
            'Included in your price'
          )}
        </span>
      </div>

      <div className={styles.fareOptionBaggage}>
        <div className={styles.fareOptionBagRow}>
          <FaCheckCircle className={styles.fareBagYes} />
          <span>Personal item</span>
        </div>
        <div className={styles.fareOptionBagRow}>
          {baggage.hasCabin ? (
            <FaCheckCircle className={styles.fareBagYes} />
          ) : (
            <FaTimesCircle className={styles.fareBagNo} />
          )}
          <span>
            {baggage.hasCabin
              ? (baggage.cabin || 'Cabin bag included')
              : 'No Carry-on Baggage'}
          </span>
        </div>
        <div className={styles.fareOptionBagRow}>
          {baggage.hasChecked ? (
            <FaCheckCircle className={styles.fareBagYes} />
          ) : (
            <FaTimesCircle className={styles.fareBagNo} />
          )}
          <span>
            {baggage.hasChecked
              ? (baggage.checked || 'Checked bag included')
              : 'No Check-in Baggage'}
          </span>
        </div>
        {refundLine ? (
          <div className={styles.fareOptionBagRow}>
            {refundLine.tone === 'yes' ? (
              <FaCheckCircle className={styles.fareBagYes} />
            ) : refundLine.tone === 'warn' ? (
              <IoInformationCircleOutline className={styles.fareBagWarn} />
            ) : (
              <FaTimesCircle className={styles.fareBagNo} />
            )}
            <span>{refundLine.text}</span>
          </div>
        ) : null}
        {changeLine ? (
          <div className={styles.fareOptionBagRow}>
            {changeLine.tone === 'yes' ? (
              <FaCheckCircle className={styles.fareBagYes} />
            ) : changeLine.tone === 'warn' ? (
              <IoInformationCircleOutline className={styles.fareBagWarn} />
            ) : (
              <FaTimesCircle className={styles.fareBagNo} />
            )}
            <span>{changeLine.text}</span>
          </div>
        ) : null}
      </div>

      <span
        role="link"
        tabIndex={0}
        className={styles.fareOptionMoreInfo}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onMoreInfo?.(flight);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onMoreInfo?.(flight);
          }
        }}
      >
        click here for more information
      </span>
    </button>
  );
}

export default function FareOptionsModal({
  opened,
  onClose,
  options = [],
  onConfirm,
  confirming = false,
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [detailFlight, setDetailFlight] = useState(null);
  const [canGoPrev, setCanGoPrev] = useState(false);
  const [canGoNext, setCanGoNext] = useState(false);
  const isMobile = useMediaQuery('(max-width: 768px)');
  const fareSwiperRef = useRef(null);
  const navId = useId().replace(/:/g, '');
  const prevClass = `fare-prev-${navId}`;
  const nextClass = `fare-next-${navId}`;

  const syncFareNav = useCallback((swiper) => {
    if (!swiper) return;
    if (swiper.isLocked || (!swiper.allowSlideNext && !swiper.allowSlidePrev)) {
      setCanGoPrev(false);
      setCanGoNext(false);
      return;
    }
    setCanGoPrev(!swiper.isBeginning);
    setCanGoNext(!swiper.isEnd);
  }, []);

  useEffect(() => {
    if (!opened) {
      setDetailFlight(null);
      return;
    }
    setSelectedIndex(0);
    setDetailFlight(null);
    setCanGoPrev(false);
    setCanGoNext(false);
  }, [opened, options]);

  useEffect(() => {
    if (!opened) return;
    const swiper = fareSwiperRef.current;
    if (!swiper) return;
    requestAnimationFrame(() => {
      swiper.update();
      syncFareNav(swiper);
    });
  }, [opened, options, syncFareNav]);

  const selectedFlight = options[selectedIndex] || options[0] || null;
  const summaryFlight = selectedFlight;
  const legs = useMemo(() => (summaryFlight ? groupSegments(summaryFlight) : []), [summaryFlight]);
  const passengerLabel = getPassengerLabel(summaryFlight);
  const selectedFareLabel = summaryFlight ? getFareOptionLabel(summaryFlight) : '';
  const summaryPrice = getFlightPriceSummary(summaryFlight);
  const showFareNav = options.length > 1;
  const baseAverage = useMemo(() => {
    if (!options.length) return 0;
    return Math.min(...options.map((flight) => getFlightPriceSummary(flight).averageAmount || 0));
  }, [options]);

  const handleConfirm = () => {
    if (!summaryFlight || confirming) return;
    onConfirm?.(summaryFlight);
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size={980}
      fullScreen={!!isMobile}
      centered={!isMobile}
      withCloseButton={false}
      padding={0}
      radius={isMobile ? 0 : 'lg'}
      classNames={{
        content: `${styles.fareModalContent}${isMobile ? ` ${styles.fareModalContentMobile}` : ''}`,
        body: styles.fareModalBody,
        inner: isMobile ? styles.fareModalInnerMobile : undefined,
      }}
    >
      <div className={styles.fareModal}>
        <div className={styles.fareModalHeader}>
          <p className={styles.fareModalEyebrow}>
            <LuPlane aria-hidden="true" />
            Flight details
          </p>
          <h3 className={styles.fareModalTitle}>Choose your fare</h3>
          <p className={styles.fareModalSubtitle}>Same flight, different bags and flexibility.</p>
          <button
            type="button"
            className={styles.fareModalClose}
            onClick={onClose}
            aria-label="Close fare options"
            disabled={confirming}
          >
            <IoClose size={18} />
          </button>
        </div>

        <div className={styles.fareModalScroll}>
          {legs.length > 0 && (
            <FareJourneySummary
              legs={legs}
              onViewDetails={() => {
                if (summaryFlight) setDetailFlight(summaryFlight);
              }}
            />
          )}

          <div className={styles.fareOptionsSection}>
            <div className={styles.fareOptionsHeadingRow}>
              <div className={styles.fareOptionsHeadingMain}>
                <h4 className={styles.fareOptionsHeading}>Select your fare</h4>
                <span className={styles.fareOptionsCount}>
                  {options.length} option{options.length === 1 ? '' : 's'}
                </span>
              </div>
              {showFareNav ? (
                <div className={styles.fareCarouselNav}>
                  <button
                    type="button"
                    className={`${styles.fareCarouselBtn} ${prevClass}`}
                    aria-label="Previous fares"
                    disabled={!canGoPrev}
                    aria-disabled={!canGoPrev}
                  >
                    <FaChevronLeft size={12} />
                  </button>
                  <button
                    type="button"
                    className={`${styles.fareCarouselBtn} ${nextClass}`}
                    aria-label="Next fares"
                    disabled={!canGoNext}
                    aria-disabled={!canGoNext}
                  >
                    <FaChevronRight size={12} />
                  </button>
                </div>
              ) : null}
            </div>

            <div className={styles.fareCarouselWrap}>
              <Swiper
                className={styles.fareCarousel}
                modules={[Navigation]}
                spaceBetween={14}
                slidesPerView={1}
                slidesPerGroup={1}
                watchOverflow
                observer
                observeParents
                navigation={{
                  prevEl: `.${prevClass}`,
                  nextEl: `.${nextClass}`,
                }}
                breakpoints={{
                  0: { slidesPerView: 1, slidesPerGroup: 1, spaceBetween: 12 },
                  640: { slidesPerView: 2, slidesPerGroup: 1, spaceBetween: 12 },
                  900: { slidesPerView: 3, slidesPerGroup: 1, spaceBetween: 14 },
                }}
                onSwiper={(swiper) => {
                  fareSwiperRef.current = swiper;
                  syncFareNav(swiper);
                }}
                onSlideChange={syncFareNav}
                onResize={syncFareNav}
                onBreakpoint={syncFareNav}
                onLock={syncFareNav}
                onUnlock={syncFareNav}
              >
                {options.map((flight, index) => {
                  const optionKey = `${flight?.id ?? 'flight'}-${flight?.tag ?? index}-${index}`;

                  return (
                    <SwiperSlide key={optionKey} className={styles.fareCarouselSlide}>
                      <FareOptionCard
                        flight={flight}
                        selected={selectedIndex === index}
                        onSelect={() => setSelectedIndex(index)}
                        onMoreInfo={setDetailFlight}
                        baseAverage={baseAverage}
                      />
                    </SwiperSlide>
                  );
                })}
              </Swiper>
            </div>
          </div>
        </div>

        <div className={styles.fareModalFooter}>
          <div className={styles.fareFooterMeta}>
            {selectedFareLabel ? (
              <div className={`${styles.fareFooterBlock} ${styles.fareFooterHideMobile}`}>
                <span className={styles.fareFooterLabel}>Selected fare</span>
                <span className={styles.fareFooterFareName}>{selectedFareLabel}</span>
              </div>
            ) : null}

            <div className={styles.fareFooterBlock}>
              <span className={styles.fareFooterLabel}>Total price</span>
              <div className={styles.fareFooterPrice}>
                <PriceDisplay
                  price={summaryPrice.totalAmount}
                  currency={summaryPrice.currency}
                />
              </div>
              <span className={styles.fareModalVatNote}>VAT and taxes included</span>
            </div>

            {passengerLabel ? (
              <div
                className={`${styles.fareFooterBlock} ${styles.fareFooterPassengers} ${styles.fareFooterHideMobile}`}
              >
                <span className={styles.fareFooterPassenger}>
                  <FaUser size={12} aria-hidden />
                  {passengerLabel}
                </span>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            className={styles.fareConfirmBtn}
            onClick={handleConfirm}
            disabled={!summaryFlight || confirming}
          >
            {confirming ? (
              <>
                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                Selecting…
              </>
            ) : (
              <>
                Continue
                <FaArrowRight size={12} aria-hidden />
              </>
            )}
          </button>
        </div>
      </div>

      {detailFlight ? (
        <FlightDetail
          flightdata={detailFlight}
          hideTrigger
          showFlights
          asDrawer
          onClose={() => setDetailFlight(null)}
        />
      ) : null}
    </Modal>
  );
}
