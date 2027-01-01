'use client';

import React, { useMemo, useState } from 'react';
import moment from 'moment';
import { IoChevronForward, IoChevronUp, IoChevronDown, IoInformationCircleOutline } from 'react-icons/io5';
import { MdOutlineVerifiedUser } from 'react-icons/md';
import { LuBadgeCheck, LuCircleCheck, LuHeadphones, LuShieldCheck, LuTag } from 'react-icons/lu';
import Image from 'next/image';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import FlightDetail from '@/components/Flights/FlightDetail';
import PolicyModal from './PolicyModal';
import { useCurrency } from '@/util/currency';
import airline from '@/util/airlines.json';
import {
    groupSegments,
    getCompactPassengerLabel,
    getPassengerPricingRows,
    getTravelerPricingGroups,
    hasPerTravelerPricing,
    isNonRefundable,
    formatRouteDate,
    getFareOptionLabel,
} from './flightHelpers';
import styles from './FlightSummary.module.css';

function sumSeatPrices(selectedSeats = {}) {
    return Object.values(selectedSeats).reduce((sum, bySegment) => {
        return (
            sum +
            Object.values(bySegment || {}).reduce(
                (inner, seat) => inner + Number(seat?.seatPrice || seat?.price || 0),
                0
            )
        );
    }, 0);
}

function sumBaggagePrices(baggage = {}) {
    if (Array.isArray(baggage?.items) && baggage.items.length) {
        return baggage.items.reduce((sum, bag) => sum + Number(bag?.price || 0), 0);
    }

    const byPassenger = baggage?.byPassenger || {};
    return Object.values(byPassenger).reduce((sum, byLeg) => {
        return (
            sum +
            Object.values(byLeg || {}).reduce((inner, bag) => inner + Number(bag?.price || 0), 0)
        );
    }, 0);
}

function getAirlineMeta(segment) {
    const code = String(segment?.airline?.code || '').trim().toUpperCase();
    const airlineData = airline.find((item) => item.iata === code);
    const flightNum = segment?.flight_number || segment?.flightNum || '';
    return {
        code,
        name: segment?.airline?.name || airlineData?.name || code || 'Airline',
        logo: segment?.airline?.logo_url || airlineData?.logo || '',
        flightNo: `${code}${flightNum}`.trim(),
    };
}

function getLegAirlineView(segments = []) {
    const metas = (segments || []).map(getAirlineMeta).filter((item) => item.code || item.name);
    const first = metas[0] || getAirlineMeta(segments[0]);
    const names = [...new Set(metas.map((item) => item.name).filter(Boolean))];
    const flightNos = [...new Set(metas.map((item) => item.flightNo).filter(Boolean))];

    return {
        code: first.code,
        name: names.length ? names.join(' · ') : first.name,
        logo: first.logo,
        flightNo: flightNos.join(' · '),
    };
}

function to24HourTime(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';

    const twelveHour = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])$/);
    if (twelveHour) {
        let hour = Number(twelveHour[1]);
        const minute = twelveHour[2];
        const period = twelveHour[3].toUpperCase();
        if (period === 'AM') hour = hour === 12 ? 0 : hour;
        if (period === 'PM') hour = hour === 12 ? 12 : hour + 12;
        return `${String(hour).padStart(2, '0')}:${minute}`;
    }

    const twentyFourHour = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (twentyFourHour) {
        return `${String(Number(twentyFourHour[1])).padStart(2, '0')}:${twentyFourHour[2]}`;
    }

    return '';
}

function formatClock(pointOrDatetime) {
    if (pointOrDatetime && typeof pointOrDatetime === 'object') {
        const fromTime = to24HourTime(pointOrDatetime.time);
        if (fromTime) return fromTime;
        pointOrDatetime = pointOrDatetime.datetime;
    }

    const fromTime = to24HourTime(pointOrDatetime);
    if (fromTime) return fromTime;

    const parsed = moment(
        pointOrDatetime,
        ['YYYY-MM-DD HH:mm', 'YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DDTHH:mm:ss', moment.ISO_8601],
        true
    );
    if (parsed.isValid()) return parsed.format('HH:mm');

    const loose = moment(pointOrDatetime);
    return loose.isValid() ? loose.format('HH:mm') : '--:--';
}

function getLegDurationMinutes(segments = []) {
    const totalMinutes = segments.reduce((acc, seg, idx) => {
        let time = acc + (Number(seg?.duration) || 0);
        const nextSeg = segments[idx + 1];
        if (nextSeg?.departure?.datetime && seg?.arrival?.datetime) {
            const layover = moment(nextSeg.departure.datetime).diff(moment(seg.arrival.datetime), 'minutes');
            if (Number.isFinite(layover) && layover > 0) time += layover;
        }
        return time;
    }, 0);

    if (totalMinutes > 0) return totalMinutes;

    const first = segments[0];
    const last = segments[segments.length - 1];
    if (first?.departure?.datetime && last?.arrival?.datetime) {
        const fallback = moment(last.arrival.datetime).diff(moment(first.departure.datetime), 'minutes');
        return Number.isFinite(fallback) && fallback > 0 ? fallback : 0;
    }

    return 0;
}

function getLegDurationLabel(segments = []) {
    const totalMinutes = getLegDurationMinutes(segments);
    if (!totalMinutes) return '';
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (hours && mins) return `${hours}h ${mins}m`;
    if (hours) return `${hours}h`;
    return `${mins}m`;
}

function getLegStopLabel(segments = []) {
    const stopCount = segments.length > 1 ? segments.length - 1 : Number(segments[0]?.stops) || 0;
    if (stopCount <= 0) return 'Direct';
    return `${stopCount} ${stopCount === 1 ? 'stop' : 'stops'}`;
}

function getCabinLabel(segment) {
    const cabin = segment?.cabin_class;
    if (typeof cabin === 'string' && cabin.trim()) return cabin.trim();
    if (cabin?.name) return cabin.name;
    return 'Economy';
}

const TRUST_ITEMS = [
    {
        icon: LuTag,
        title: 'Best price guarantee',
        desc: 'Found it cheaper? We match it.',
    },
    {
        icon: LuCircleCheck,
        title: 'Verified partners',
        desc: 'Licensed and insured suppliers only.',
    },
    {
        icon: LuHeadphones,
        title: '24/7 support',
        desc: 'Real people before, during and after.',
    },
    {
        icon: LuShieldCheck,
        title: 'No hidden fees',
        desc: 'The price you see is the price you pay.',
    },
];

function firstAncillaryCurrency(ancillarySelections, fallback) {
    const bags = ancillarySelections?.baggage?.items || [];
    if (bags[0]?.currency) return bags[0].currency;

    const byPassenger = ancillarySelections?.baggage?.byPassenger || {};
    for (const byLeg of Object.values(byPassenger)) {
        const bag = Object.values(byLeg || {})[0];
        if (bag?.currency) return bag.currency;
    }

    for (const bySegment of Object.values(ancillarySelections?.seats || {})) {
        const seat = Object.values(bySegment || {})[0];
        if (seat?.seatCurrency || seat?.currency) return seat.seatCurrency || seat.currency;
    }

    return fallback;
}

export default function FlightSummary({ flightDetails, ancillarySelections = null }) {
    const { currency: selectedCurrency, rates } = useCurrency();
    const [policyOpen, setPolicyOpen] = useState(false);
    const [priceExpanded, setPriceExpanded] = useState(true);
    const [taxExpanded, setTaxExpanded] = useState(false);
    const [expandedTravelers, setExpandedTravelers] = useState({
        adult: true,
        child: false,
        infant: false,
    });
    const [flightDetailOpen, setFlightDetailOpen] = useState(false);

    const segmentGroups = groupSegments(flightDetails);
    const nonRefundable = isNonRefundable(flightDetails);
    const fareLabel = getFareOptionLabel(flightDetails);
    const passengerLabel = getCompactPassengerLabel(flightDetails);
    const showTravelerBreakdown = hasPerTravelerPricing(flightDetails);
    const travelerGroups = showTravelerBreakdown ? getTravelerPricingGroups(flightDetails) : [];
    const pricingRows = showTravelerBreakdown
        ? []
        : getPassengerPricingRows(flightDetails, selectedCurrency, rates);
    const pricing = flightDetails?.pricing;
    const taxAmount = (
        Number(pricing?.tax_amount || 0) + Number(pricing?.markup_details?.total_markup_amount || 0)
    ).toFixed(2);
    const baseTotal = Number(pricing?.total_amount || 0);
    const currency = pricing?.currency;

    const baggageTotal = useMemo(
        () => sumBaggagePrices(ancillarySelections?.baggage || {}),
        [ancillarySelections?.baggage]
    );
    const seatsTotal = useMemo(
        () => sumSeatPrices(ancillarySelections?.seats || {}),
        [ancillarySelections?.seats]
    );
    const addOnCurrency = firstAncillaryCurrency(ancillarySelections, currency);
    const totalAmount = baseTotal + baggageTotal + seatsTotal;

    const toggleTraveler = (key) => {
        setExpandedTravelers((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    return (
        <aside className={styles.summary}>
            <div className={styles.flightCard}>
                {/* {nonRefundable ? (
                    <div className={styles.refundBanner}>
                        You are booking a <strong>non-refundable</strong> ticket
                    </div>
                ) : (
                    <div className={`${styles.refundBanner} ${styles.refundBannersuccess}`}>
                        You are booking a <strong>refundable</strong> ticket
                    </div>
                )} */}

                {segmentGroups.map((group, index) => {
                    const firstSegment = group.segments[0]
                    const lastSegment = group.segments[group.segments.length - 1]
                    const airlineMeta = getLegAirlineView(group.segments)
                    const durationLabel = getLegDurationLabel(group.segments)
                    const stopLabel = getLegStopLabel(group.segments)
                    const cabinLabel = getCabinLabel(firstSegment)
                    const dayDiff = moment(lastSegment?.arrival?.datetime).isValid()
                        ? moment(lastSegment.arrival.datetime)
                            .startOf('day')
                            .diff(moment(firstSegment?.departure?.datetime).startOf('day'), 'days')
                        : 0
                    const fareBits = [
                        airlineMeta.flightNo,
                        fareLabel && fareLabel !== '-' ? fareLabel : '',
                        cabinLabel,
                    ].filter(Boolean)

                    return (
                        <React.Fragment key={`${group.label || 'leg'}-${index}`}>
                            {index > 0 && <div className={styles.routeDivider} />}
                            <button
                                type="button"
                                className={styles.routeRow}
                                onClick={() => setFlightDetailOpen(true)}
                                aria-label={`View ${group.label || 'flight'} details`}
                            >
                                <div className={styles.routeHeader}>
                                    <div className={styles.routeInfo}>
                                        {segmentGroups.length > 1 && group.label && (
                                            <p className={styles.routeLegLabel}>{group.label}</p>
                                        )}
                                        <p className={styles.routeText}>
                                            {firstSegment.departure.city} ({firstSegment.departure.airport_code}) →{' '}
                                            {lastSegment.arrival.city} ({lastSegment.arrival.airport_code})
                                        </p>
                                        <p className={styles.routeMeta}>
                                            {formatRouteDate(firstSegment.departure.datetime)}
                                            {passengerLabel && ` · ${passengerLabel}`}
                                        </p>
                                    </div>
                                    <IoChevronForward className={styles.routeChevron} aria-hidden />
                                </div>

                                <div className={styles.airlineRow}>
                                    <span className={styles.airlineLogoWrap}>
                                        {airlineMeta.logo ? (
                                            <Image
                                                src={airlineMeta.logo}
                                                alt=""
                                                width={42}
                                                height={42}
                                                quality={60}
                                                className={styles.airlineLogo}
                                            />
                                        ) : (
                                            <span className={styles.airlineLogoFallback}>
                                                {airlineMeta.code || '✈'}
                                            </span>
                                        )}
                                    </span>
                                    <span className={styles.airlineCopy}>
                                        <span className={styles.airlineName}>{airlineMeta.name}</span>
                                        <span className={styles.airlineMeta}>{fareBits.join(' · ')}</span>
                                    </span>
                                </div>

                                <div className={styles.timeline}>
                                    <div className={styles.timelineSide}>
                                        <span className={styles.timelineTime}>
                                            {formatClock(firstSegment.departure)}
                                        </span>
                                        <span className={styles.timelineCode}>
                                            {firstSegment.departure.airport_code}
                                        </span>
                                    </div>
                                    <div className={styles.timelineMid}>
                                        {durationLabel && (
                                            <span className={styles.timelineDuration}>{durationLabel}</span>
                                        )}
                                        <span className={styles.timelineLine} aria-hidden="true" />
                                        <span className={styles.timelineStops}>{stopLabel}</span>
                                    </div>
                                    <div className={`${styles.timelineSide} ${styles.timelineSideEnd}`}>
                                        <span className={styles.timelineTime}>
                                            {formatClock(lastSegment.arrival)}
                                            {dayDiff > 0 ? <sup>+{dayDiff}</sup> : null}
                                        </span>
                                        <span className={styles.timelineCode}>
                                            {lastSegment.arrival.airport_code}
                                        </span>
                                    </div>
                                </div>
                            </button>
                        </React.Fragment>
                    )
                })}

                <div className={styles.cardDividerDashed} />

                <button
                    type="button"
                    className={styles.policyLink}
                    onClick={() => setPolicyOpen(true)}
                >
                    <IoInformationCircleOutline className={styles.policyIcon} aria-hidden />
                    Baggage &amp; Cancellation Policy
                </button>
            </div>

            <div className={styles.priceCard}>
                <button
                    type="button"
                    className={styles.priceHeader}
                    onClick={() => setPriceExpanded((prev) => !prev)}
                    aria-expanded={priceExpanded}
                >
                    <span className={styles.priceHeaderLeft}>
                        <span className={styles.priceLabel}>Total price</span>
                        {priceExpanded ? (
                            <IoChevronUp className={styles.priceChevron} aria-hidden />
                        ) : (
                            <IoChevronDown className={styles.priceChevron} aria-hidden />
                        )}
                    </span>
                    <div className={styles.priceHeaderRight}>
                        <span className={styles.priceTotal}>
                            <PriceDisplay currency={currency || addOnCurrency} price={totalAmount} />
                        </span>
                        <span className={styles.priceVatNote}>Included VAT and tax</span>
                    </div>
                </button>

                {priceExpanded && (
                    <div className={styles.priceBody}>
                        <div className={styles.cardDividerSolid} />

                        {showTravelerBreakdown && travelerGroups.length > 0 ? (
                            travelerGroups.map((group) => {
                                const isOpen = expandedTravelers[group.key] !== false;
                                const personCount = Math.max(1, Number(group.count) || 1);
                                const personLabel = (group.singular || group.key || 'traveler').toLowerCase();
                                const farePerPerson = Number((Number(group.fare || 0) / personCount).toFixed(2));
                                const taxPerPerson = Number((Number(group.tax || 0) / personCount).toFixed(2));
                                const totalPerPerson = Number((Number(group.total || 0) / personCount).toFixed(2));

                                return (
                                    <div key={group.key} className={styles.travelerGroup}>
                                        <button
                                            type="button"
                                            className={styles.travelerToggle}
                                            onClick={() => toggleTraveler(group.key)}
                                            aria-expanded={isOpen}
                                        >
                                            <span className={styles.travelerLabel}>{group.label}</span>
                                            <span className={styles.travelerToggleRight}>
                                                <span className={styles.priceRowAmount}>
                                                    <PriceDisplay
                                                        currency={group.currency}
                                                        price={group.total}
                                                    />
                                                </span>
                                                {isOpen ? (
                                                    <IoChevronUp className={styles.taxChevron} aria-hidden />
                                                ) : (
                                                    <IoChevronDown className={styles.taxChevron} aria-hidden />
                                                )}
                                            </span>
                                        </button>

                                        {isOpen && (
                                            <div className={styles.travelerDetails}>
                                                {farePerPerson > 0 && (
                                                    <div className={styles.travelerDetailRow}>
                                                        <span>Fare per {personLabel}</span>
                                                        <span>
                                                            <PriceDisplay
                                                                currency={group.currency}
                                                                price={farePerPerson}
                                                            />
                                                        </span>
                                                    </div>
                                                )}
                                                {taxPerPerson > 0 && (
                                                    <div className={styles.travelerDetailRow}>
                                                        <span>Taxes per {personLabel}</span>
                                                        <span>
                                                            <PriceDisplay
                                                                currency={group.currency}
                                                                price={taxPerPerson}
                                                            />
                                                        </span>
                                                    </div>
                                                )}
                                                {totalPerPerson > 0 && (
                                                    <div className={styles.travelerDetailRowTotal}>
                                                        <span>Total per {personLabel}</span>
                                                        <span>
                                                            <PriceDisplay
                                                                currency={group.currency}
                                                                price={totalPerPerson}
                                                            />
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        ) : (
                            <>
                                {pricingRows.map((row) => (
                                    <div key={row.key} className={styles.priceRow}>
                                        <div className={styles.priceRowLeft}>
                                            <span className={styles.priceRowTitle}>{row.label}</span>
                                        </div>
                                        <span className={styles.priceRowAmount}>
                                            <PriceDisplay currency={row.currency} price={row.amount} />
                                        </span>
                                    </div>
                                ))}

                                <div className={styles.taxRow}>
                                    <button
                                        type="button"
                                        className={styles.taxToggle}
                                        onClick={() => setTaxExpanded((prev) => !prev)}
                                        aria-expanded={taxExpanded}
                                    >
                                        <span>Total tax</span>
                                        {taxExpanded ? (
                                            <IoChevronUp className={styles.taxChevron} aria-hidden />
                                        ) : (
                                            <IoChevronDown className={styles.taxChevron} aria-hidden />
                                        )}
                                    </button>
                                    <span className={styles.priceRowAmount}>
                                        <PriceDisplay currency={currency} price={taxAmount} />
                                    </span>
                                </div>

                                {taxExpanded && (
                                    <p className={styles.taxNote}>
                                        Taxes and surcharges included in the total fare as charged by the
                                        airline and authorities.
                                    </p>
                                )}
                            </>
                        )}

                        {(baggageTotal > 0 || seatsTotal > 0) && (
                            <>
                                <div className={styles.cardDividerDashed} />

                                {baggageTotal > 0 && (
                                    <div className={styles.priceRow}>
                                        <div className={styles.priceRowLeft}>
                                            <span className={styles.priceRowTitle}>Extra baggage</span>
                                        </div>
                                        <span className={styles.priceRowAmount}>
                                            <PriceDisplay
                                                currency={addOnCurrency || currency}
                                                price={baggageTotal}
                                            />
                                        </span>
                                    </div>
                                )}

                                {seatsTotal > 0 && (
                                    <div className={styles.priceRow}>
                                        <div className={styles.priceRowLeft}>
                                            <span className={styles.priceRowTitle}>Seats</span>
                                        </div>
                                        <span className={styles.priceRowAmount}>
                                            <PriceDisplay
                                                currency={addOnCurrency || currency}
                                                price={seatsTotal}
                                            />
                                        </span>
                                    </div>
                                )}
                            </>
                        )}

                        <div className={styles.cardDividerDashed} />

                        <div className={styles.bookingFeeRow}>
                            <span className={styles.bookingFeeLabel}>Booking fee</span>
                            <span className={styles.bookingFeeValue}>Free</span>
                        </div>
                    </div>
                )}
            </div>

            <p className={styles.supportNote}>
                <MdOutlineVerifiedUser aria-hidden="true" />
                Free 24/7 support on this booking
            </p>

            <section className={styles.trustCard} aria-labelledby="flight-trust-title">
                <div className={styles.trustHeader}>
                    <LuBadgeCheck className={styles.trustHeaderIcon} aria-hidden="true" />
                    <h2 id="flight-trust-title" className={styles.trustTitle}>Why book with us</h2>
                </div>

                <ul className={styles.trustList}>
                    {TRUST_ITEMS.map((item) => {
                        const Icon = item.icon;
                        return (
                            <li key={item.title} className={styles.trustItem}>
                                <span className={styles.trustIcon} aria-hidden="true">
                                    <Icon />
                                </span>
                                <div>
                                    <p className={styles.trustItemTitle}>{item.title}</p>
                                    <p className={styles.trustItemText}>{item.desc}</p>
                                </div>
                            </li>
                        );
                    })}
                </ul>

                <div className={styles.trustHelp}>
                    <LuHeadphones className={styles.trustHelpIcon} aria-hidden="true" />
                    <div>
                        <p className={styles.trustHelpTitle}>Need help?</p>
                        <p className={styles.trustHelpText}>
                            Call <a href="tel:01217772522">0121 777 2522</a>
                            {' or '}
                            WhatsApp{' '}
                            <a href="https://wa.me/447309803307" target="_blank" rel="noopener noreferrer">
                                07309 803307
                            </a>
                        </p>
                    </div>
                </div>
            </section>

            <FlightDetail
                flightdata={flightDetails}
                hideTrigger
                showFlights={flightDetailOpen}
                onClose={() => setFlightDetailOpen(false)}
            />

            <PolicyModal
                opened={policyOpen}
                onClose={() => setPolicyOpen(false)}
                flightDetails={flightDetails}
                segmentGroups={segmentGroups}
                ancillarySelections={ancillarySelections}
            />
        </aside>
    );
}
