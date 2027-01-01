'use client';

import React, { useState, useMemo } from 'react';
import { Modal } from '@mantine/core';
import moment from 'moment';
import { IoMdClose } from 'react-icons/io';
import { IoInformationCircleOutline } from 'react-icons/io5';
import { FaSuitcase, FaSuitcaseRolling } from 'react-icons/fa';
import { LuBell, LuPlane } from 'react-icons/lu';
import {
    getCancellationAirlineFee,
    getAirlineFeeLabel,
    getPassengerPenaltiesMap,
    getBaggageLabel,
    getFareOptionLabel,
    isCabinBag,
} from './flightHelpers';
import { useCurrency } from '@/util/currency';
import { AirportList } from '@/util/AirportList';
import airline from '@/util/airlines.json';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import styles from './PolicyModal.module.css';

const TABS = [
    { id: 'flight', label: 'Flight details' },
    { id: 'baggage', label: 'Baggage allowance' },
    { id: 'policies', label: 'Cancellation & change policies' },
];

const PASSENGER_TYPE_LABELS = {
    adult: 'Adult',
    child: 'Child',
    infant: 'Infant',
};

const PASSENGER_ORDER = ['adult', 'child', 'infant'];

const REQUEST_TIMES = [
    {
        key: 'before',
        label: '1 or more hours before departure',
    },
    {
        key: 'after',
        label: 'After departure or within 1 hour of departure',
    },
];

function getRouteLabel(group) {
    const first = group?.segments?.[0];
    const last = group?.segments?.[group.segments.length - 1];
    if (!first || !last) return '';

    const from =
        first.departure?.city ||
        first.departure?.city_name ||
        first.departure?.airport_code ||
        '';
    const to =
        last.arrival?.city ||
        last.arrival?.city_name ||
        last.arrival?.airport_code ||
        '';

    return `${from} - ${to}`;
}

function getStatusLabel(group) {
    const label = String(group?.label || '').toLowerCase();
    const isReturn = label.includes('return');
    const isDepart = label.includes('depart');

    if (isReturn) return 'Return flight';
    if (isDepart) return 'Departure flight';
    return group?.label || 'Flight';
}

function getBadgeClass(label) {
    const key = String(label || '').toLowerCase();
    if (key.includes('return')) return styles.badgeReturn;
    if (key.includes('depart')) return styles.badgeDepart;
    return styles.badgeOther;
}

function getAirportName(code) {
    const airportCode = String(code || '').trim().toUpperCase();
    if (!airportCode) return '';
    const airport = AirportList.find((item) => item.airportCode === airportCode);
    if (!airport) return airportCode;
    const name = String(airport.airportName || '').trim();
    if (!name || /^all airports$/i.test(name)) {
        return airport.cityName || airportCode;
    }
    return name;
}

function formatAirportPoint(point) {
    const code = String(point?.airport_code || '').trim().toUpperCase();
    const name = getAirportName(code) || point?.city || point?.city_name || code;
    if (!code) return name;
    return `${name} (${code})`;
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

function parseFlightMoment(datetime) {
    if (!datetime) return null;

    const parsed = moment(
        datetime,
        ['YYYY-MM-DD HH:mm', 'YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DDTHH:mm:ss', 'YYYY-MM-DDTHH:mm:ssZ', moment.ISO_8601],
        true
    );
    if (parsed.isValid()) return parsed;

    const loose = moment(datetime);
    return loose.isValid() ? loose : null;
}

function formatClock(pointOrDatetime) {
    if (pointOrDatetime && typeof pointOrDatetime === 'object') {
        const fromTime = to24HourTime(pointOrDatetime.time);
        if (fromTime) return fromTime;
        const parsed = parseFlightMoment(pointOrDatetime.datetime);
        return parsed ? parsed.format('HH:mm') : '--:--';
    }

    const fromTime = to24HourTime(pointOrDatetime);
    if (fromTime) return fromTime;

    const parsed = parseFlightMoment(pointOrDatetime);
    return parsed ? parsed.format('HH:mm') : '--:--';
}

function formatDuration(minutes) {
    const total = Math.max(0, Number(minutes) || 0);
    if (!total) return '';
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    if (hours && mins) return `${hours}h ${mins}m`;
    if (hours) return `${hours}h`;
    return `${mins}m`;
}

function getSegmentDuration(segment) {
    const duration = Number(segment?.duration) || 0;
    if (duration > 0) return duration;
    if (segment?.departure?.datetime && segment?.arrival?.datetime) {
        const departure = parseFlightMoment(segment.departure.datetime);
        const arrival = parseFlightMoment(segment.arrival.datetime);
        if (!departure || !arrival) return 0;
        const diff = arrival.diff(departure, 'minutes');
        return Number.isFinite(diff) && diff > 0 ? diff : 0;
    }
    return 0;
}

function getAirlineName(segment) {
    const code = String(segment?.airline?.code || '').trim().toUpperCase();
    const airlineData = airline.find((item) => item.iata === code);
    return segment?.airline?.name || airlineData?.name || code || '';
}

function getFlightNo(segment) {
    const code = String(segment?.airline?.code || '').trim().toUpperCase();
    const flightNum = segment?.flight_number || segment?.flightNum || '';
    return `${code}${flightNum}`.trim();
}

function getCabinLabel(segment) {
    const cabin = segment?.cabin_class;
    if (typeof cabin === 'string' && cabin.trim()) return cabin.trim();
    if (cabin?.name) return cabin.name;
    return 'Economy';
}

function getDayDiff(departure, arrival) {
    const departureMoment = parseFlightMoment(departure);
    const arrivalMoment = parseFlightMoment(arrival);
    if (!departureMoment || !arrivalMoment) return 0;
    return arrivalMoment.clone().startOf('day').diff(departureMoment.clone().startOf('day'), 'days');
}

function matchExtraBagsToGroup(items = [], group, groupIndex) {
    const label = String(group?.label || '').toLowerCase();
    const isReturn = label.includes('return') || groupIndex === 1;

    return items.filter((bag) => {
        const legId = String(bag?.legId || '').toLowerCase();
        const legLabel = String(bag?.legLabel || '').toLowerCase();

        if (isReturn) {
            return legId === 'return' || legLabel.includes('return');
        }

        return (
            legId === 'outbound' ||
            legId === 'flight' ||
            legLabel.includes('outbound') ||
            legLabel.includes('depart') ||
            (!legId && groupIndex === 0) ||
            (legId && legId !== 'return' && !legLabel.includes('return') && groupIndex === 0)
        );
    });
}

export default function PolicyModal({
    opened,
    onClose,
    flightDetails,
    segmentGroups = [],
    ancillarySelections = null,
}) {
    const { currency, rates } = useCurrency();
    const [activeTab, setActiveTab] = useState('baggage');

    const selectedBaggageItems = useMemo(() => {
        const items = ancillarySelections?.baggage?.items;
        if (Array.isArray(items) && items.length) return items;

        const byPassenger = ancillarySelections?.baggage?.byPassenger || {};
        const flat = [];
        Object.entries(byPassenger).forEach(([passengerId, byLeg]) => {
            Object.entries(byLeg || {}).forEach(([legId, bag]) => {
                if (!bag) return;
                flat.push({
                    ...bag,
                    passengerId,
                    legId,
                });
            });
        });
        return flat;
    }, [ancillarySelections]);

    const normalizeBaggageEntry = (entry) => {
        if (!entry) return null;
        const baggage = Array.isArray(entry) ? entry[0] : entry;
        if (!baggage || typeof baggage !== 'object') return null;
        if (!baggage.cabin && !baggage.checked) return null;
        return baggage;
    };

    const getBaggageByPassenger = (segment) => {
        const baggageInfo = segment?.baggage_info;
        if (!baggageInfo) return [];

        return PASSENGER_ORDER.map((type) => {
            const baggage = normalizeBaggageEntry(baggageInfo[type]);
            if (!baggage) return null;
            return {
                key: type,
                label: PASSENGER_TYPE_LABELS[type] || type,
                cabin: baggage.cabin || '',
                checked: baggage.checked || '',
            };
        }).filter(Boolean);
    };

    const passengerColumns = useMemo(() => {
        const types = new Set();

        segmentGroups.forEach((group, groupIndex) => {
            const map = getPassengerPenaltiesMap(
                flightDetails?.penalties,
                group?.segmentIndices,
                { allowUnscopedFallback: groupIndex === 0 }
            );
            PASSENGER_ORDER.forEach((type) => {
                if (map[type]) types.add(type);
            });
        });

        const cols = PASSENGER_ORDER.filter((type) => types.has(type));
        return cols.length ? cols : ['adult'];
    }, [flightDetails?.penalties, segmentGroups]);

    const fareLabel = getFareOptionLabel(flightDetails);

    const renderFlightDetails = (group) => {
        const segments = group?.segments || [];
        const firstSegment = segments[0];
        if (!firstSegment) return null;

        const airlineNames = [...new Set(segments.map(getAirlineName).filter(Boolean))];
        const flightNos = [...new Set(segments.map(getFlightNo).filter(Boolean))];
        const departureMoment = parseFlightMoment(firstSegment.departure?.datetime);
        const dateLabel = departureMoment ? departureMoment.format('ddd D MMM') : '';
        const metaBits = [
            dateLabel,
            airlineNames.join(' · '),
            flightNos.join(' · '),
            fareLabel && fareLabel !== '-' ? fareLabel : '',
        ].filter(Boolean);

        return (
            <div className={styles.flightBlock}>
                <div className={styles.routeCard}>
                    <div className={styles.baggageCardHeader}>
                        <span className={`${styles.legBadge} ${getBadgeClass(group.label)}`}>
                            {group.label || 'Flight'}
                        </span>
                        <span className={styles.routeText}>{getRouteLabel(group)}</span>
                    </div>
                    {metaBits.length > 0 && (
                        <p className={styles.routeMeta}>{metaBits.join(' · ')}</p>
                    )}
                </div>

                {segments.map((segment, segmentIndex) => {
                    const nextSegment = segments[segmentIndex + 1];
                    const dayDiff = getDayDiff(segment.departure?.datetime, segment.arrival?.datetime);
                    const durationLabel = formatDuration(getSegmentDuration(segment));
                    const segmentBits = [
                        getFlightNo(segment),
                        durationLabel,
                        getCabinLabel(segment),
                    ].filter(Boolean);
                    const nextDeparture = parseFlightMoment(nextSegment?.departure?.datetime);
                    const currentArrival = parseFlightMoment(segment.arrival?.datetime);
                    const layoverMinutes = nextDeparture && currentArrival
                        ? nextDeparture.diff(currentArrival, 'minutes')
                        : 0;

                    return (
                        <React.Fragment key={`${getFlightNo(segment) || 'seg'}-${segmentIndex}`}>
                            <div className={styles.segmentRow}>
                                <span className={styles.segmentIcon} aria-hidden="true">
                                    <LuPlane />
                                </span>
                                <div className={styles.segmentBody}>
                                    <p className={styles.segmentTitle}>
                                        {formatClock(segment.departure)}{' '}
                                        {formatAirportPoint(segment.departure)}
                                        {' → '}
                                        {formatClock(segment.arrival)}
                                        {dayDiff > 0 ? <sup>+{dayDiff}</sup> : null}
                                        {' '}
                                        {formatAirportPoint(segment.arrival)}
                                    </p>
                                    {segmentBits.length > 0 && (
                                        <p className={styles.segmentMeta}>{segmentBits.join(' · ')}</p>
                                    )}
                                </div>
                            </div>

                            {nextSegment && Number.isFinite(layoverMinutes) && layoverMinutes > 0 && (
                                <p className={styles.layoverNote}>
                                    Layover in {segment.arrival?.airport_code || segment.arrival?.city || 'connection'}
                                    {' · '}
                                    {formatDuration(layoverMinutes)}
                                </p>
                            )}
                        </React.Fragment>
                    );
                })}
            </div>
        );
    };

    const renderBaggageCard = (group, groupIndex = 0) => {
        const segmentWithBaggage =
            group.segments.find((segment) => segment?.baggage_info) || group.segments[0];
        const passengers = getBaggageByPassenger(segmentWithBaggage);
        const cabinRows = passengers.filter((p) => p.cabin);
        const checkedRows = passengers.filter((p) => p.checked);
        const hasAny = cabinRows.length > 0 || checkedRows.length > 0;
        const extraBags = matchExtraBagsToGroup(selectedBaggageItems, group, groupIndex);

        return (
            <div className={styles.baggageCard}>
                <div className={styles.baggageCardHeader}>
                    <span className={`${styles.legBadge} ${getBadgeClass(group.label)}`}>
                        {group.label}
                    </span>
                    <span className={styles.routeText}>{getRouteLabel(group)}</span>
                </div>

                {!hasAny ? (
                    <p className={styles.emptyBaggage}>
                        Baggage details are not available for this flight. Please contact the airline for allowance information.
                    </p>
                ) : (
                    <div className={styles.baggageRows}>
                        {cabinRows.length > 0 && (
                            <div className={styles.baggageRow}>
                                <div className={`${styles.baggageIcon} ${styles.baggageIconCabin}`}>
                                    <FaSuitcaseRolling />
                                </div>
                                <div className={styles.baggageBody}>
                                    <h5 className={styles.baggageTypeTitle}>Carry-on baggage</h5>
                                    <div className={styles.baggageList}>
                                        {cabinRows.map((row) => (
                                            <p key={`cabin-${row.key}`}>
                                                <strong>{row.label}:</strong> {row.cabin}
                                            </p>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {checkedRows.length > 0 && (
                            <div className={styles.baggageRow}>
                                <div className={`${styles.baggageIcon} ${styles.baggageIconChecked}`}>
                                    <FaSuitcase />
                                </div>
                                <div className={styles.baggageBody}>
                                    <h5 className={styles.baggageTypeTitle}>Checked baggage</h5>
                                    <div className={styles.baggageList}>
                                        {checkedRows.map((row) => (
                                            <p key={`checked-${row.key}`}>
                                                <strong>{row.label}:</strong> {row.checked}
                                            </p>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {extraBags.length > 0 && (
                    <div className={styles.extraBagBox}>
                        <div className={styles.extraBagHeader}>
                            <span className={styles.extraBagBadge}>Added</span>
                            <h5 className={styles.extraBagTitle}>Additional baggage added</h5>
                        </div>
                        <ul className={styles.extraBagList}>
                            {extraBags.map((bag, index) => {
                                const cabin = isCabinBag(bag);
                                return (
                                    <li
                                        key={`${bag.passengerId || 'p'}-${bag.legId || index}-${bag.ancillary_key || index}`}
                                        className={styles.extraBagItem}
                                    >
                                        <div className={styles.extraBagMain}>
                                            <span
                                                className={`${styles.extraBagTag}${cabin ? ` ${styles.extraBagTagCabin}` : ` ${styles.extraBagTagChecked}`}`}
                                            >
                                                {cabin ? 'Cabin' : 'Checked'}
                                            </span>
                                            <div className={styles.extraBagText}>
                                                <span className={styles.extraBagName}>
                                                    {getBaggageLabel(bag)}
                                                </span>
                                                <span className={styles.extraBagMeta}>
                                                    {[bag.passengerName, bag.legLabel]
                                                        .filter(Boolean)
                                                        .join(' · ') || 'Extra bag'}
                                                </span>
                                            </div>
                                        </div>
                                        <span className={styles.extraBagPrice}>
                                            <PriceDisplay
                                                currency={bag.currency}
                                                price={bag.price}
                                            />
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                )}

                <p className={styles.baggageFootnote}>
                    *Baggage sizes include wheels and handles.
                </p>
            </div>
        );
    };

    const formatFeeDisplay = (rawLabel, type) => {
        const text = String(rawLabel || '').trim();
        const lower = text.toLowerCase();

        if (!text || text === '—') {
            return <span className={styles.feeMuted}>—</span>;
        }

        if (
            lower.includes('non-refundable') ||
            lower.includes('not permitted') ||
            lower.includes('not allowed')
        ) {
            if (type === 'cancellation') {
                return <span className={styles.feeBlocked}>Non-refundable</span>;
            }
            return <span className={styles.feeBlocked}>Not permitted</span>;
        }

        if (lower === 'no fee' || lower === 'free' || lower === 'included') {
            return <span className={styles.feeFree}>Free</span>;
        }

        return <span className={styles.feeAmount}>{text}</span>;
    };

    const getGroupFees = (type, group, groupIndex) => {
        const beforeKey =
            type === 'reschedule' ? 'change_before_departure' : 'refund_before_departure';
        const afterKey =
            type === 'reschedule' ? 'change_after_departure' : 'refund_after_departure';

        const getFeeLabel = (penalty) =>
            type === 'reschedule'
                ? getAirlineFeeLabel(penalty, currency, rates)
                : getCancellationAirlineFee(penalty, currency, rates);

        const penaltiesByPassenger = getPassengerPenaltiesMap(
            flightDetails?.penalties,
            group?.segmentIndices,
            { allowUnscopedFallback: groupIndex === 0 }
        );

        return {
            before: Object.fromEntries(
                passengerColumns.map((passengerType) => [
                    passengerType,
                    getFeeLabel(penaltiesByPassenger[passengerType]?.[beforeKey]),
                ])
            ),
            after: Object.fromEntries(
                passengerColumns.map((passengerType) => [
                    passengerType,
                    getFeeLabel(penaltiesByPassenger[passengerType]?.[afterKey]),
                ])
            ),
        };
    };

    const renderPolicyTable = (type) => {
        const sectionTitle =
            type === 'reschedule'
                ? 'Change fee (same cabin class)'
                : 'Cancellation fee (price per passenger)';

        return (
            <div className={styles.policySection}>
                <h4 className={styles.sectionTitle}>{sectionTitle}</h4>
                <div className={styles.tableWrap}>
                    <table className={styles.policyTable}>
                        <thead>
                            <tr>
                                <th>Status</th>
                                <th>Request time</th>
                                {passengerColumns.map((typeKey) => (
                                    <th key={typeKey}>
                                        {PASSENGER_TYPE_LABELS[typeKey] || typeKey} ticket
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {segmentGroups.map((group, groupIndex) => {
                                const fees = getGroupFees(type, group, groupIndex);
                                const statusLabel = getStatusLabel(group);
                                const route = getRouteLabel(group);

                                return REQUEST_TIMES.map((request, requestIndex) => {
                                    const feeMap = request.key === 'before' ? fees.before : fees.after;

                                    return (
                                        <tr key={`${type}-${groupIndex}-${request.key}`}>
                                            {requestIndex === 0 && (
                                                <td
                                                    className={styles.statusCell}
                                                    rowSpan={REQUEST_TIMES.length}
                                                >
                                                    <div className={styles.statusMain}>{statusLabel}</div>
                                                    {route && (
                                                        <div className={styles.statusRoute}>{route}</div>
                                                    )}
                                                </td>
                                            )}
                                            <td className={styles.requestCell}>{request.label}</td>
                                            {passengerColumns.map((passengerType) => (
                                                <td key={passengerType} className={styles.feeCell}>
                                                    {formatFeeDisplay(feeMap[passengerType], type)}
                                                </td>
                                            ))}
                                        </tr>
                                    );
                                });
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    };

    const activeTitle = TABS.find((tab) => tab.id === activeTab)?.label || 'Flight details';

    return (
        <Modal
            opened={opened}
            onClose={onClose}
            centered
            size="auto"
            withCloseButton={false}
            padding={0}
            radius={20}
            overlayProps={{ backgroundOpacity: 0.45, blur: 3 }}
            classNames={{
                content: styles.modalContent,
                body: styles.modalBody,
                inner: styles.modalInner,
            }}
        >
            <div className={styles.wrapper}>
                <div className={styles.header}>
                    <h2 className={styles.title}>{activeTitle}</h2>
                    <button type="button" onClick={onClose} className={styles.closeBtn} aria-label="Close">
                        <IoMdClose size={18} />
                    </button>
                </div>

                <div className={styles.tabs} role="tablist">
                    {TABS.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={activeTab === tab.id}
                            className={`${styles.tab} ${activeTab === tab.id ? styles.tabActive : ''}`}
                            onClick={() => setActiveTab(tab.id)}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className={styles.content}>
                    {activeTab === 'flight' && (
                        <>
                            {segmentGroups.map((group, groupIndex) => (
                                <div key={`flight-${groupIndex}`}>
                                    {renderFlightDetails(group)}
                                </div>
                            ))}
                        </>
                    )}

                    {activeTab === 'baggage' && (
                        <>
                            {segmentGroups.map((group, groupIndex) => (
                                <div key={`baggage-${groupIndex}`} className={styles.flightBlock}>
                                    {renderBaggageCard(group, groupIndex)}
                                </div>
                            ))}

                            {selectedBaggageItems.length > 0 && (
                                <div className={styles.extraBagSummaryNote}>
                                    Extra baggage shown above is what you added during checkout and will be charged with your booking.
                                </div>
                            )}

                            <div className={styles.specialBox}>
                                <div className={styles.specialIcon}>
                                    <LuBell />
                                </div>
                                <div>
                                    <h4 className={styles.specialTitle}>Special baggage</h4>
                                    <p className={styles.specialText}>
                                        Airlines have their own rules for special items such as musical instruments or sports equipment. Contact the airline or our team before you travel.
                                    </p>
                                </div>
                            </div>
                        </>
                    )}

                    {activeTab === 'policies' && (
                        <>
                            <div className={styles.infoBanner}>
                                <IoInformationCircleOutline className={styles.infoBannerIcon} aria-hidden="true" />
                                <p>
                                    Change and cancellation fees follow the airline&apos;s fare rules. Our service fees may also apply.
                                </p>
                            </div>

                            {renderPolicyTable('cancellation')}
                            {renderPolicyTable('reschedule')}
                        </>
                    )}
                </div>
            </div>
        </Modal>
    );
}
