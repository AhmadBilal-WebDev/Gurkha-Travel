'use client'
import React, { useState, useEffect } from 'react'
import { Drawer, Modal } from '@mantine/core';
import { FaAngleDown, FaPlane, FaClock } from "react-icons/fa";
import { MdCancel, MdSwapHoriz, MdOutlineShield } from "react-icons/md";
import { IoMdClose } from "react-icons/io";
import { LuArrowRight, LuBriefcase, LuLuggage, LuPlane } from "react-icons/lu";
import { HiOutlineShoppingBag } from "react-icons/hi2";
import moment from 'moment';
import { AirportList } from '@/util/AirportList';
import Image from 'next/image';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import { getFlightPriceSummary, getPassengerPenaltiesMap, getTravelerCounts, groupSegments } from './Checkout/flightHelpers';
import styles from './FlightDetail.module.css';

const POLICY_ROWS = [
    {
        key: 'refund_before_departure',
        title: 'Refund before departure',
        type: 'refund',
        Icon: MdCancel,
    },
    {
        key: 'refund_after_departure',
        title: 'Refund after departure',
        type: 'refund',
        Icon: MdCancel,
    },
    {
        key: 'change_before_departure',
        title: 'Change before departure',
        type: 'change',
        Icon: MdSwapHoriz,
    },
    {
        key: 'change_after_departure',
        title: 'Change after departure',
        type: 'change',
        Icon: MdSwapHoriz,
    },
];

const PASSENGER_ORDER = ['adult', 'child', 'infant'];
const PASSENGER_LABELS = {
    adult: 'Adult',
    child: 'Child',
    infant: 'Infant',
};

function getPolicyStatus(penalty, type) {
    if (!penalty || penalty.allowed !== true) {
        return {
            allowed: false,
            badge: type === 'refund' ? 'Non-refundable' : 'Not permitted',
            description:
                type === 'refund'
                    ? 'Refunds are not allowed for this ticket.'
                    : 'Date changes are not allowed for this ticket.',
        };
    }

    const amount = Number(penalty.penalty_amount);
    const hasFee = Number.isFinite(amount) && amount > 0 && penalty.penalty_currency;

    if (hasFee) {
        return {
            allowed: true,
            badge: 'Fee applies',
            description: type === 'refund' ? 'Refund allowed for a cancellation fee.' : 'Changes permitted with airline fee.',
            fee: { amount, currency: penalty.penalty_currency },
        };
    }

    return {
        allowed: true,
        badge: 'Free',
        description:
            type === 'refund'
                ? 'Cancellation allowed at no additional airline fee.'
                : 'Changes allowed at no additional airline fee.',
    };
}

function renderPolicyGrid(passengerPenalties) {
    const rows = POLICY_ROWS.filter((row) => passengerPenalties[row.key] != null);
    if (!rows.length) return null;

    return (
        <div className={styles.penaltiesGrid}>
            {rows.map(({ key, title, type, Icon }) => {
                const status = getPolicyStatus(passengerPenalties[key], type);
                return (
                    <div
                        key={key}
                        className={`${styles.penaltyCard} ${status.allowed ? styles.penaltyCardAllowed : styles.penaltyCardBlocked}`}
                    >
                        <div className={styles.penaltyCardHeader}>
                            <div className={styles.penaltyIconWrap}>
                                <Icon />
                            </div>
                            <div className={styles.penaltyCardHeading}>
                                <span className={styles.penaltyLabel}>{title}</span>
                                <span
                                    className={`${styles.penaltyBadge} ${status.allowed ? (status.fee ? styles.badgeFee : styles.badgeAllowed) : styles.badgeBlocked}`}
                                >
                                    {status.badge}
                                </span>
                            </div>
                        </div>
                        <p className={styles.penaltyText}>{status.description}</p>
                        {status.fee && (
                            <div className={styles.penaltyFeeRow}>
                                <span className={styles.penaltyFeeLabel}>Airline fee</span>
                                <strong className={styles.penaltyFeeValue}>
                                    <PriceDisplay price={status.fee.amount} currency={status.fee.currency} />
                                </strong>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

function formatDuration(minutes) {
    const mins = Math.max(0, Number(minutes) || 0);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h <= 0) return `${m} min`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
}

function formatAirDuration(minutes) {
    const mins = Math.max(0, Number(minutes) || 0);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h <= 0) return `${m}m in the air`;
    if (m === 0) return `${h}h in the air`;
    return `${h}h ${m}m in the air`;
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

function formatFlightClock(point) {
    const fromTime = to24HourTime(point?.time);
    if (fromTime) return fromTime;

    const parsed = moment(
        point?.datetime,
        ['YYYY-MM-DD HH:mm', 'YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DDTHH:mm:ss', moment.ISO_8601],
        true
    );
    if (parsed.isValid()) return parsed.format('HH:mm');

    const loose = moment(point?.datetime);
    return loose.isValid() ? loose.format('HH:mm') : '--:--';
}

function getAirportInfo(code) {
    const airport = AirportList.find((a) => a.airportCode === code);
    if (!airport) {
        return {
            name: code,
            meta: code,
            city: code,
        };
    }
    const isAllAirports = /^all airports$/i.test(String(airport.airportName || '').trim());
    return {
        name: isAllAirports ? (airport.cityName || airport.airportCode) : airport.airportName,
        meta: isAllAirports
            ? `${airport.countryName || ''} · ${airport.airportCode}`.replace(/^\s·\s/, '')
            : `${airport.cityName}, ${airport.countryName} · ${airport.airportCode}`,
        city: airport.cityName,
    };
}

function getGroupDurationMinutes(segments) {
    if (!segments?.length) return 0;
    const first = segments[0];
    const last = segments[segments.length - 1];
    const total = moment(last.arrival.datetime).diff(moment(first.departure.datetime), 'minutes');
    if (Number.isFinite(total) && total > 0) return total;
    return segments.reduce((sum, segment) => sum + (Number(segment.duration) || 0), 0);
}

export default function FlightDetail({
    flightdata,
    outlineBtn,
    showFlights,
    onClose,
    hideTrigger = false,
    asDrawer = false,
    triggerClassName,
    triggerLabel = 'Flight Details',
    plainTrigger = false,
    onSelect,
    selectDisabled = false,
}) {
    const [modalOpen, setModalOpen] = useState(false);
    const [modalSize, setModalSize] = useState('100%');
    const [activeGroupIndex, setActiveGroupIndex] = useState(0);
    const [expandedPolicyPassengers, setExpandedPolicyPassengers] = useState({
        adult: true,
        child: false,
        infant: false,
    });

    useEffect(() => {
        const updateSize = () => {
            setModalSize(window.innerWidth > 768 ? '760px' : '100%');
        };

        updateSize();
        window.addEventListener('resize', updateSize);

        return () => window.removeEventListener('resize', updateSize);
    }, []);

    useEffect(() => {
        if (showFlights !== undefined) {
            setModalOpen(showFlights);
        }
    }, [showFlights])

    useEffect(() => {
        if (modalOpen) setActiveGroupIndex(0);
    }, [modalOpen, flightdata]);

    const handlemodalopenclose = () => {
        const next = !modalOpen;
        setModalOpen(next);
        if (!next && onClose) onClose();
    };

    const togglePolicyPassenger = (type) => {
        setExpandedPolicyPassengers((prev) => ({
            ...prev,
            [type]: !prev[type],
        }));
    };

    const getStopsLabel = (segments) => {
        const stops = segments.length - 1;
        if (stops <= 0) return 'Direct';
        return `${stops} ${stops === 1 ? 'Stop' : 'Stops'}`;
    };

    const normalizeBaggageEntry = (entry) => {
        if (!entry) return null;
        const baggage = Array.isArray(entry) ? entry[0] : entry;
        if (!baggage || typeof baggage !== 'object') return null;

        const checked = baggage.checked || '';
        const cabin = baggage.cabin || '';
        if (!checked && !cabin) return null;

        return {
            checked,
            cabin,
            summary: [checked, cabin].filter(Boolean).join(' + '),
        };
    };

    const getBaggageByPassenger = (segments) => {
        const segmentWithBaggage = segments.find((segment) => segment?.baggage_info);
        const baggageInfo = segmentWithBaggage?.baggage_info;
        if (!baggageInfo) return [];

        return PASSENGER_ORDER.map((type) => {
            const baggage = normalizeBaggageEntry(baggageInfo[type]);
            if (!baggage) return null;
            return {
                key: type,
                label: PASSENGER_LABELS[type] || type,
                ...baggage,
            };
        }).filter(Boolean);
    };

    const renderPenalties = (group, groupIndex) => {
        const penaltiesByPassenger = getPassengerPenaltiesMap(
            flightdata?.penalties,
            group?.segmentIndices,
            { allowUnscopedFallback: groupIndex === 0 }
        );
        const passengerTypes = PASSENGER_ORDER.filter((type) => penaltiesByPassenger[type]);
        if (!passengerTypes.length) return null;
        const singlePassenger = passengerTypes.length === 1;

        return (
            <div className={styles.penaltiesSection}>
                <h6 className={styles.penaltiesTitle}>
                    <MdOutlineShield aria-hidden="true" />
                    Cancellation & change policy
                </h6>
                {groups.length > 1 && group?.label && (
                    <p className={styles.penaltiesHint}>
                        Airline fees shown per passenger · {group.label === 'Departure' || group.label === 'Return' ? `${group.label} Flight` : group.label}.
                    </p>
                )}
                <div className={styles.policyReferenceNote} role="note">
                    For reference only. Airline fees are per passenger and can change. The final rules are shown at checkout.
                </div>

                <div className={styles.policyPassengerList}>
                    {passengerTypes.map((type) => {
                        const isOpen = singlePassenger || !!expandedPolicyPassengers[type];
                        const label = PASSENGER_LABELS[type] || type;

                        return (
                            <div key={`${group?.label || groupIndex}-${type}`} className={`${styles.policyPassengerGroup} ${singlePassenger ? styles.policyPassengerGroupPlain : ''}`}>
                                {!singlePassenger && (
                                    <button
                                        type="button"
                                        className={styles.policyPassengerToggle}
                                        onClick={() => togglePolicyPassenger(type)}
                                        aria-expanded={isOpen}
                                    >
                                        <span>{label}</span>
                                        <FaAngleDown
                                            className={`${styles.policyPassengerChevron} ${isOpen ? styles.policyPassengerChevronOpen : ''}`}
                                            aria-hidden
                                        />
                                    </button>
                                )}

                                {isOpen && (
                                    <div className={singlePassenger ? styles.policyPassengerBodyPlain : styles.policyPassengerBody}>
                                        {renderPolicyGrid(penaltiesByPassenger[type])}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    const groups = groupSegments(flightdata);
    const activeGroup = groups[Math.min(activeGroupIndex, Math.max(groups.length - 1, 0))] || groups[0];
    const firstSegment = activeGroup?.segments?.[0];
    const lastSegment = activeGroup?.segments?.[activeGroup.segments.length - 1];
    const routeFrom = getAirportInfo(firstSegment?.departure?.airport_code).city;
    const routeTo = getAirportInfo(lastSegment?.arrival?.airport_code).city;
    const headerFlightNo = `${firstSegment?.airline?.code || ''}${firstSegment?.flight_number || ''}`.trim();
    const headerMeta = [
        firstSegment?.airline?.name,
        headerFlightNo,
        firstSegment?.cabin_class?.name ? `${firstSegment.cabin_class.name} fare` : '',
    ].filter(Boolean).join(' · ');
    const priceSummary = getFlightPriceSummary(flightdata);
    const travelerCounts = getTravelerCounts(flightdata);
    const priceAmount = flightdata?.pricing?.total_amount != null ? priceSummary.averageAmount : null;
    const priceCurrency = priceSummary.currency || flightdata?.pricing?.currency;
    const priceLabel = (Number(travelerCounts.child) || 0) + (Number(travelerCounts.infant) || 0) > 0
        ? 'Per passenger, taxes included'
        : 'Per adult, taxes included';

    const handleSelectFlight = () => {
        if (!onSelect || selectDisabled) return;
        setModalOpen(false);
        if (onClose) onClose();
        onSelect(flightdata);
    };

    return (
        <div>
            {!hideTrigger && outlineBtn !== 'umrahgetaway' && (
                <div>
                    {outlineBtn ? (
                        <button onClick={() => setModalOpen(true)} className="btn btn-outline-secondary btn-sm me-2"><FaPlane /> {outlineBtn}</button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setModalOpen(true)}
                            className={triggerClassName || styles.detailsTrigger}
                        >
                            {!plainTrigger && <FaPlane className={styles.detailsTriggerIcon} />}
                            <span>{triggerLabel}</span>
                            {!plainTrigger && <FaAngleDown className={styles.detailsTriggerChevron} />}
                        </button>
                    )}
                </div>
            )}
            {(() => {
                const panel = (
                    <div className={styles.modalWrapper}>
                        <div className={styles.hero}>
                            <Image
                                src="/images/home/jeddah.jpg"
                                alt=""
                                fill
                                sizes="760px"
                                className={styles.heroImage}
                                priority={false}
                            />
                            <div className={styles.heroShade} />
                            <div className={styles.heroContent}>
                                <div className={styles.heroLeft}>
                                    <div className={styles.headerIcon}><LuPlane /></div>
                                    <div>
                                        <p className={styles.heroKicker}>Flight details</p>
                                        <h2 className={styles.headerTitle}>{routeFrom} to {routeTo}</h2>
                                        {headerMeta && <p className={styles.heroMeta}>{headerMeta}</p>}
                                    </div>
                                </div>
                                <button type="button" onClick={handlemodalopenclose} className={styles.closeBtn} aria-label="Close">
                                    <IoMdClose size={20} />
                                </button>
                            </div>
                        </div>

                        {groups.length > 0 && (
                            <div className={styles.legTabs} role="tablist" aria-label="Flight legs">
                                {groups.map((group, index) => {
                                    const first = group.segments[0];
                                    return (
                                        <button
                                            key={`${group.label}-${index}`}
                                            type="button"
                                            role="tab"
                                            aria-selected={index === activeGroupIndex}
                                            className={`${styles.legTab} ${index === activeGroupIndex ? styles.legTabActive : ''}`}
                                            onClick={() => setActiveGroupIndex(index)}
                                        >
                                            <LuPlane aria-hidden="true" />
                                            <span>
                                                <strong>{group.label}</strong>
                                                <em>{moment(first?.departure?.datetime).format('ddd D MMM YYYY')}</em>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        <div className={styles.body}>
                            {activeGroup && (() => {
                                const group = activeGroup;
                                const index = Math.min(activeGroupIndex, groups.length - 1);
                                const baggageByPassenger = getBaggageByPassenger(group.segments);
                                const first = group.segments[0];
                                const last = group.segments[group.segments.length - 1];
                                const depInfo = getAirportInfo(first?.departure?.airport_code);
                                const arrInfo = getAirportInfo(last?.arrival?.airport_code);
                                const dayDiff = moment(last?.arrival?.datetime)
                                    .startOf('day')
                                    .diff(moment(first?.departure?.datetime).startOf('day'), 'days');

                                return (
                                    <div className={styles.flightGroup}>
                                        <div className={styles.summaryCard}>
                                            <div className={styles.summarySide}>
                                                <strong>{formatFlightClock(first?.departure)}</strong>
                                                <span>{first?.departure?.airport_code}</span>
                                                <em>{depInfo.city}</em>
                                            </div>
                                            <div className={styles.summaryMid}>
                                                <span>{formatDuration(getGroupDurationMinutes(group.segments))} total</span>
                                                <div className={styles.summaryLine}>
                                                    <i />
                                                    <LuPlane aria-hidden="true" />
                                                    <i />
                                                </div>
                                                <b>{getStopsLabel(group.segments)}</b>
                                            </div>
                                            <div className={`${styles.summarySide} ${styles.summarySideEnd}`}>
                                                <strong>
                                                    {formatFlightClock(last?.arrival)}
                                                    {dayDiff > 0 && <sup className={styles.dayDiff}>+{dayDiff}</sup>}
                                                </strong>
                                                <span>{last?.arrival?.airport_code}</span>
                                                <em>{arrInfo.city}</em>
                                            </div>
                                        </div>

                                        <div className={styles.itinerary}>
                                            {group.segments.map((segment, idx) => {
                                                const dep = getAirportInfo(segment.departure.airport_code);
                                                const arr = getAirportInfo(segment.arrival.airport_code);
                                                const nextSegment = group.segments[idx + 1];
                                                let layoverMinutes = 0;
                                                if (nextSegment) {
                                                    layoverMinutes = moment(nextSegment.departure.datetime).diff(
                                                        moment(segment.arrival.datetime),
                                                        'minutes'
                                                    );
                                                }
                                                const isShortConnection = layoverMinutes > 0 && layoverMinutes < 90;
                                                const flightNo = `${segment.airline?.code || ''}${segment.flight_number || ''}`;
                                                const cabin = segment.cabin_class?.name || 'Economy';
                                                const segDayDiff = moment(segment.arrival.datetime)
                                                    .startOf('day')
                                                    .diff(moment(segment.departure.datetime).startOf('day'), 'days');

                                                return (
                                                    <React.Fragment key={idx}>
                                                        <div className={styles.legCard}>
                                                            <div className={styles.legHead}>
                                                                <div className={styles.legHeadLeft}>
                                                                    <div className={styles.flightInfoIcon}>
                                                                        {segment.airline?.logo_url ? (
                                                                            <Image
                                                                                src={segment.airline.logo_url}
                                                                                height={28}
                                                                                width={28}
                                                                                quality={100}
                                                                                className={styles.airlineLogo}
                                                                                alt={segment.airline.code || segment.airline.name || 'Airline'}
                                                                            />
                                                                        ) : (
                                                                            <FaPlane size={12} />
                                                                        )}
                                                                    </div>
                                                                    <div>
                                                                        <strong>{segment.airline?.name || 'Airline'}{flightNo ? ` · ${flightNo}` : ''}</strong>
                                                                        <span>{cabin} · {formatAirDuration(segment.duration)}</span>
                                                                    </div>
                                                                </div>
                                                                <span className={styles.cabinBadge}>{cabin}</span>
                                                            </div>

                                                            <div className={styles.segmentTimeline}>
                                                                <div className={styles.segmentEnd}>
                                                                    <span className={`${styles.legDot} ${styles.legDotOpen}`} />
                                                                    <div className={styles.segmentTime}>
                                                                        <strong>{formatFlightClock(segment.departure)}</strong>
                                                                        <em>{moment(segment.departure.datetime).format('D MMM YYYY')}</em>
                                                                    </div>
                                                                    <div className={styles.segmentAirport}>
                                                                        <strong>{dep.name}</strong>
                                                                        <em>{dep.city} · {segment.departure.airport_code}</em>
                                                                    </div>
                                                                </div>
                                                                <div className={styles.segmentMid}>
                                                                    <LuPlane aria-hidden="true" />
                                                                    <span>{formatDuration(segment.duration)}</span>
                                                                </div>
                                                                <div className={`${styles.segmentEnd} ${styles.segmentEndArrival}`}>
                                                                    <span className={`${styles.legDot} ${styles.legDotFilled}`} />
                                                                    <div className={styles.segmentTime}>
                                                                        <strong>
                                                                            {formatFlightClock(segment.arrival)}
                                                                            {segDayDiff > 0 && <sup className={styles.dayDiff}>+{segDayDiff}</sup>}
                                                                        </strong>
                                                                        <em>{moment(segment.arrival.datetime).format('D MMM YYYY')}</em>
                                                                    </div>
                                                                    <div className={styles.segmentAirport}>
                                                                        <strong>{arr.name}</strong>
                                                                        <em>{arr.city} · {segment.arrival.airport_code}</em>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {nextSegment && (
                                                            <div className={styles.layoverBox}>
                                                                <div className={styles.layoverIconWrap}>
                                                                    <FaClock />
                                                                </div>
                                                                <div className={styles.layoverContent}>
                                                                    <p className={styles.layoverTitle}>
                                                                        {isShortConnection ? 'Short connection' : 'Connection'} in {arr.city}{' '}
                                                                        <strong>{formatDuration(layoverMinutes)}</strong>
                                                                    </p>
                                                                    <p className={styles.layoverHint}>
                                                                        Proceed directly to your next gate after arrival.
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </React.Fragment>
                                                );
                                            })}
                                        </div>

                                        {baggageByPassenger.length > 0 && (
                                            <div className={styles.baggageSection}>
                                                <div className={styles.baggageHeader}>
                                                    <LuBriefcase className={styles.baggageHeaderIcon} />
                                                    <span>Baggage allowance</span>
                                                </div>
                                                <div className={styles.baggageList}>
                                                    {baggageByPassenger.map((baggage) => (
                                                        <div key={baggage.key} className={styles.baggageItem}>
                                                            <span className={styles.baggageLabel}>{baggage.label}</span>
                                                            <div className={styles.baggageRows}>
                                                                {/* <div className={styles.baggageRow}>
                                                                    <HiOutlineShoppingBag aria-hidden="true" />
                                                                    <div>
                                                                        <em>Personal item</em>
                                                                        <strong>Under the seat</strong>
                                                                    </div>
                                                                </div> */}
                                                                <div className={styles.baggageRow}>
                                                                    <LuBriefcase aria-hidden="true" />
                                                                    <div>
                                                                        <em>Cabin bag</em>
                                                                        <strong>{baggage.cabin || 'Not included'}</strong>
                                                                    </div>
                                                                </div>
                                                                <div className={styles.baggageRow}>
                                                                    <LuLuggage aria-hidden="true" />
                                                                    <div>
                                                                        <em>Checked bag</em>
                                                                        <strong>{baggage.checked || 'Not included'}</strong>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {renderPenalties(group, index)}
                                    </div>
                                );
                            })()}
                        </div>

                        <div className={styles.footer}>
                            <div className={styles.footerPrice}>
                                <span>{priceLabel}</span>
                                {priceAmount != null && (
                                    <strong>
                                        <PriceDisplay price={priceAmount} currency={priceCurrency} />
                                    </strong>
                                )}
                            </div>
                            <div className={styles.footerActions}>
                                <button type="button" onClick={handlemodalopenclose} className={styles.closeDetailsBtn}>
                                    Close
                                </button>
                                {onSelect && (
                                    <button
                                        type="button"
                                        onClick={handleSelectFlight}
                                        disabled={selectDisabled}
                                        className={styles.selectFlightBtn}
                                    >
                                        Select this flight
                                        <LuArrowRight aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                );

                if (asDrawer) {
                    return (
                        <Drawer
                            opened={modalOpen}
                            onClose={handlemodalopenclose}
                            position="right"
                            size={modalSize === '100%' ? '100%' : 620}
                            withCloseButton={false}
                            padding={0}
                            overlayProps={{ backgroundOpacity: 0.45, blur: 2 }}
                            classNames={{
                                inner: styles.drawerInner,
                                content: styles.drawerContent,
                                body: styles.drawerBody,
                            }}
                            zIndex={1000}
                        >
                            {panel}
                        </Drawer>
                    );
                }

                return (
                    <Modal
                        overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}
                        opened={modalOpen}
                        onClose={handlemodalopenclose}
                        size={modalSize}
                        withCloseButton={false}
                        padding={0}
                        radius="lg"
                        classNames={{
                            inner: styles.modalInner,
                            content: styles.modalContent,
                            body: styles.modalBody,
                        }}
                    >
                        {panel}
                    </Modal>
                );
            })()}
        </div>
    )
}
