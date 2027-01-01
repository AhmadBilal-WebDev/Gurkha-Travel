'use client'
import React, { useRef, useEffect, useState } from 'react'
import styles from './voucher.module.css'
import moment from 'moment'
import { FaUser, FaPrint, FaFileInvoice, FaHome, FaChair } from 'react-icons/fa'
import { MdFlight, MdLuggage, MdConfirmationNumber } from 'react-icons/md'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import FlightBookingDetailLoader from '@/components/Loader/FlightBookinfDetailLoader'
import Image from 'next/image'
import QRCode from 'react-qr-code'
import { IoWarningOutline } from 'react-icons/io5'
import { groupSegments } from '@/components/Flights/Checkout/flightHelpers'
import './print.css'

export default function FlightVoucher() {
  const voucherRef = useRef()
  const { id } = useParams();
  const [voucherDetail, setVoucherDetail] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [voucherUrl, setVoucherUrl] = useState('');
  const originalTitleRef = useRef('');

  const getPrintFileName = () => {
    const ref = String(voucherDetail?.booking_reference || id || 'flight')
      .replace(/[\\/:*?"<>|]+/g, '-')
      .trim();
    const lead = voucherDetail?.passenger_details?.[0];
    const leadName = [lead?.firstName, lead?.lastName]
      .filter(Boolean)
      .join(' ')
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
    return `${ref}${leadName ? `-${leadName}` : ''}-Voucher`;
  };

  const handlePrint = () => {
    if (!originalTitleRef.current) originalTitleRef.current = document.title;
    document.title = getPrintFileName();
    window.print();
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setVoucherUrl(window.location.href);
    }
    fetchDetails();
  }, [id]);

  useEffect(() => {
    originalTitleRef.current = document.title;
    const onBeforePrint = () => {
      if (!originalTitleRef.current) originalTitleRef.current = document.title;
      document.title = getPrintFileName();
    };
    const onAfterPrint = () => {
      if (originalTitleRef.current) document.title = originalTitleRef.current;
    };
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, [id, voucherDetail?.booking_reference, voucherDetail?.passenger_details]);

  const fetchDetails = async () => {
    setIsLoading(true);
    try {
      const responses = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flights/booking/details`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking_reference: id }),
      });
      const res = await responses.json();
      setIsLoading(false);
      if (res.success) {
       
        setVoucherDetail(res?.data);
      } else {
        setErrorMessage(res?.message);
      }
    } catch (err) {
      setIsLoading(false);
      console.error("Error fetching flight details:", err);
    }
  };

  const getAirportName = (point) => point?.airport_name || point?.name || point?.airport_code || point?.iata_code || '';
  const getCityName = (point) => point?.city || point?.airport_code || point?.iata_code || '';
  const getAirportCode = (point) => point?.airport_code || point?.iata_code || '';
  const getAirlineName = (airline) => airline?.name || airline?.code || airline?.iata_code || '';
  const getAirlineCode = (airline) => airline?.code || airline?.iata_code || '';

  const formatDuration = (minutes) => {
    if (!minutes && minutes !== 0) return '—';
    const mins = Number(minutes);
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  };

  const getTripTypeLabel = () => {
    const t = voucherDetail?.flight_details?.trip_type;
    if (t === 'one_way') return 'One Way Flight';
    if (t === 'return') return 'Return Flight';
    if (t === 'multi_city' || t === 'multicity') return 'Multi City Flight';
    return 'Flight Details';
  };

  const getChangeFlightJourneys = () => {
    const list = voucherDetail?.changed_segments?.changeFlightList;
    if (!Array.isArray(list)) return [];
    return list.filter((journey) => journey && Array.isArray(journey.segments));
  };

  const hasAirlineScheduleChange = () => getChangeFlightJourneys().length > 0;

  const formatGroupMeta = (group, idx) => {
    let displayLabel = group.label || `Flight ${idx + 1}`;
    if (displayLabel === 'Departure') displayLabel = 'Departure Flight';
    if (displayLabel === 'Return') displayLabel = 'Return Flight';

    const first = group.segments?.[0]?.departure;
    const last = group.segments?.[group.segments.length - 1]?.arrival;
    const routeLabel =
      first && last
        ? `${getCityName(first)} (${getAirportCode(first)}) → ${getCityName(last)} (${getAirportCode(last)})`
        : '';

    return { ...group, displayLabel, routeLabel };
  };

  const getOriginalSegmentGroups = () => {
    const groups = groupSegments({
      segments: voucherDetail?.segments || [],
      trip_type: voucherDetail?.flight_details?.trip_type,
      search_criteria:
        voucherDetail?.flight_details?.search_criteria ||
        voucherDetail?.search_criteria,
    });

    return groups.map((group, idx) => formatGroupMeta(group, idx));
  };

  const getSegmentGroups = () => {
    const originalGroups = getOriginalSegmentGroups();
    const changeJourneys = getChangeFlightJourneys();
    if (!changeJourneys.length) return originalGroups;

    const usedSeq = new Set();
    const merged = originalGroups.map((group, idx) => {
      const journeySeq = String(idx + 1);
      const change = changeJourneys.find((journey) => String(journey.journey_seq) === journeySeq);
      if (!change) {
        return { ...group, originalSegments: group.segments, isUpdated: false };
      }

      usedSeq.add(journeySeq);
      return formatGroupMeta(
        {
          ...group,
          segments: change.segments,
          originalSegments: group.segments,
          isUpdated: true,
          isCancelled: change.segments.length === 0,
        },
        idx
      );
    });

    changeJourneys.forEach((change) => {
      const journeySeq = String(change.journey_seq || '');
      if (!journeySeq || usedSeq.has(journeySeq)) return;
      merged.push(
        formatGroupMeta(
          {
            label: `Flight ${journeySeq}`,
            segments: change.segments,
            originalSegments: [],
            isUpdated: true,
            isCancelled: change.segments.length === 0,
          },
          merged.length
        )
      );
    });

    return merged;
  };

  const getEffectiveSegments = () => getSegmentGroups().flatMap((group) => group.segments || []);

  const getTotalPassengers = () => {
    if (!voucherDetail?.passenger_counts) return '';
    const { adults = 0, children = 0, infants = 0 } = voucherDetail.passenger_counts;
    return [
      adults > 0 && `${adults} Adult${adults > 1 ? 's' : ''}`,
      children > 0 && `${children} Child${children > 1 ? 'ren' : ''}`,
      infants > 0 && `${infants} Infant${infants > 1 ? 's' : ''}`,
    ].filter(Boolean).join(', ');
  };

  const getPassengerTypeLabel = (type) => {
    if (!type) return '';
    if (type === 'adult' || type === 'ADT') return 'Adult';
    if (type === 'child' || type === 'CHD') return 'Child';
    if (type === 'infant' || type === 'infant_without_seat' || type === 'INF') return 'Infant';
    return type.charAt(0).toUpperCase() + type.slice(1);
  };

  const getCardTypeLabel = (cardType) => {
    if (!cardType) return '—';
    const type = String(cardType).toLowerCase();
    if (type === 'p' || type === 'passport') return 'Passport';
    if (type === 'n' || type === 'id' || type === 'id_card') return 'ID Card';
    if (type === 'o' || type === 'other') return 'Other';
    return cardType;
  };

  const getChangedPnrList = () =>
    Array.isArray(voucherDetail?.changed_pnr_list) ? voucherDetail.changed_pnr_list.filter(Boolean) : [];

  const hasChangedPnrList = () => getChangedPnrList().length > 0;

  const normalizeFlightNum = (value) => String(value || '').replace(/\s+/g, '').toUpperCase();

  const flightNumsMatch = (pnrFlightNum, segment) => {
    const pnrNum = normalizeFlightNum(pnrFlightNum);
    const segNum = normalizeFlightNum(segment?.flight_number);
    const airline = normalizeFlightNum(getAirlineCode(segment?.airline));
    if (!pnrNum || !segNum) return false;
    return pnrNum === segNum || pnrNum === `${airline}${segNum}` || pnrNum.endsWith(segNum);
  };

  const routeMatchesSegment = (pnrItem, segment) => {
    const dep = String(getAirportCode(segment?.departure) || '').toUpperCase();
    const arr = String(getAirportCode(segment?.arrival) || '').toUpperCase();
    return (
      String(pnrItem?.departure || '').toUpperCase() === dep &&
      String(pnrItem?.arrival || '').toUpperCase() === arr
    );
  };

  const findPnrInList = (list, segment) => {
    if (!Array.isArray(list) || !list.length || !segment) return null;
    return (
      list.find((item) => routeMatchesSegment(item, segment)) ||
      list.find((item) => flightNumsMatch(item.flightNum, segment)) ||
      null
    );
  };

  const getPnrForFlight = (flightNum) => {
    const lists = hasChangedPnrList()
      ? [getChangedPnrList(), voucherDetail?.pnr_list]
      : [voucherDetail?.pnr_list];

    for (const list of lists) {
      const match = (list || []).find((item) => {
        const pnrNum = normalizeFlightNum(item?.flightNum);
        const target = normalizeFlightNum(flightNum);
        return pnrNum === target || pnrNum.endsWith(target);
      });
      if (match) return match;
    }
    return null;
  };

  const getPnrForSegment = (segment) => {
    if (hasChangedPnrList()) {
      const changedMatch = findPnrInList(getChangedPnrList(), segment);
      if (changedMatch) return changedMatch;
    }
    return findPnrInList(voucherDetail?.pnr_list, segment) || getPnrForFlight(segment?.flight_number);
  };

  const getDisplayAirPnr = () => {
    if (hasChangedPnrList()) {
      const changedAirPnr = getChangedPnrList().find((item) => item?.airPnr || item?.pnr);
      if (changedAirPnr) return changedAirPnr.airPnr || changedAirPnr.pnr;
    }
    return voucherDetail?.air_pnr || '';
  };

  const namesMatch = (left, right) =>
    String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase();

  const getSeatForPassenger = (passenger, flightNum) => {
    return passenger?.seats?.find(
      (s) => String(s.flightNum) === String(flightNum) && s.seatNum
    )?.seatNum || '';
  };

  const getTicketForSegment = (flightNum, passengerIndex, segment, passenger) => {
    const pnr = segment ? getPnrForSegment(segment) : getPnrForFlight(flightNum);
    const tickets = Array.isArray(pnr?.ticketNums) ? pnr.ticketNums : [];
    if (!tickets.length) return '';

    const byIndex = tickets.find(
      (ticket) => ticket?.passengerIndex != null && Number(ticket.passengerIndex) === Number(passengerIndex)
    );
    if (byIndex?.ticketNum) return byIndex.ticketNum;

    if (passenger) {
      const byName = tickets.find(
        (ticket) =>
          namesMatch(ticket.firstName, passenger.firstName) &&
          namesMatch(ticket.lastName, passenger.lastName)
      );
      if (byName?.ticketNum) return byName.ticketNum;

      const byCard = passenger.cardNum
        ? tickets.find((ticket) => ticket.cardNum && String(ticket.cardNum) === String(passenger.cardNum))
        : null;
      if (byCard?.ticketNum) return byCard.ticketNum;

      const byBirthday = passenger.dateOfBirth
        ? tickets.find((ticket) => ticket.birthday && String(ticket.birthday) === String(passenger.dateOfBirth))
        : null;
      if (byBirthday?.ticketNum) return byBirthday.ticketNum;
    }

    if (
      tickets.length === 1 &&
      tickets[0]?.ticketNum &&
      (voucherDetail?.passenger_details || []).length === 1
    ) {
      return tickets[0].ticketNum;
    }

    return '';
  };

  const getLayoverMinutes = (currentSeg, nextSeg) => {
    if (!currentSeg?.arrival?.datetime || !nextSeg?.departure?.datetime) return null;
    return moment(nextSeg.departure.datetime).diff(moment(currentSeg.arrival.datetime), 'minutes');
  };

  const paidAncillaries = voucherDetail?.baggage_info?.paid;
  const hasPaidBaggage = paidAncillaries?.baggage?.length > 0;
  const hasPaidSeats = paidAncillaries?.seat?.length > 0;

  const routeSummary = () => {
    const segments = getEffectiveSegments();
    if (!segments?.length) return '—';
    const first = segments[0]?.departure;
    const last = segments[segments.length - 1]?.arrival;
    return `${getCityName(first)} (${getAirportCode(first)}) → ${getCityName(last)} (${getAirportCode(last)})`;
  };

  const formatSegmentWhen = (point) =>
    point?.datetime ? moment(point.datetime).format('DD MMM YYYY, HH:mm') : '—';

  const getClockMinutes = (departure, arrival) => {
    if (!departure?.datetime || !arrival?.datetime) return null;
    const mins = moment(arrival.datetime).diff(moment(departure.datetime), 'minutes');
    return Number.isFinite(mins) ? mins : null;
  };

  const getDisplayDuration = (segment, originalSegment) => {
    if (segment?.departure?.timestamp && segment?.arrival?.timestamp) {
      const mins = Math.round((Number(segment.arrival.timestamp) - Number(segment.departure.timestamp)) / 60000);
      if (mins > 0) return mins;
    }

    const updatedClock = getClockMinutes(segment?.departure, segment?.arrival);
    const originalClock = getClockMinutes(originalSegment?.departure, originalSegment?.arrival);
    if (
      updatedClock != null &&
      originalClock != null &&
      originalSegment?.duration != null &&
      Number.isFinite(Number(originalSegment.duration))
    ) {
      const timezoneOffset = originalClock - Number(originalSegment.duration);
      const inferred = updatedClock - timezoneOffset;
      if (inferred > 0) return inferred;
    }

    return segment?.duration;
  };

  return (
    <div className={`${styles.pageWrapper} flight-voucher-print`}>
      {isLoading ? (
        <div className={`container px-0 ${styles.confirmationWrapper}`}>
          <div className="bg-white rounded shadow p-3">
            <FlightBookingDetailLoader />
          </div>
        </div>
      ) : (
        <div className={`container px-0 ${styles.confirmationWrapper}`}>
          {errorMessage ? (
            <div className="bg-white shadow text-center p-5 rounded">
              <IoWarningOutline className="text-warning" size={120} />
              <h5 className="mt-4">{errorMessage}</h5>
            </div>
          ) : (
            <div ref={voucherRef} className={styles.voucherCard}>

              {/* ── Watermark ── */}
              <div className={styles.watermark}>
                <Image
                  src='/watermark.png'
                  width={450}
                  height={450}
                  style={{ objectFit: 'contain', width: '100%', height: '100%' }}
                  alt="Watermark"
                  quality={100}
                />
              </div>

              {/* ── Company Header Image ── */}
              {voucherDetail?.client?.header_image && (
                <Image
                  src={voucherDetail.client.header_image}
                  height={150}
                  width={1000}
                  className="w-100 h-auto d-block"
                  quality={100}
                  alt="Company Header"
                />
              )}

              {/* ── Title + QR Band ── */}
              <div className={styles.titleBand}>
                <div className={styles.titleLeft}>
                  <h1 className={styles.mainTitle}>Flight Booking<br />Voucher</h1>
                  <p className={styles.mainSubtitle}>Thank you for choosing Alhijaz Tours</p>
                </div>
                <div className={styles.titleRight}>
                  <div className={styles.qrWrapper}>
                    <QRCode value={voucherUrl || ' '} size={78} bgColor="#ffffff" fgColor="#1a1a1a" />
                  </div>
                  <span className={styles.qrLabel}>Scan the QR Code<br />to Verify Booking</span>
                </div>
              </div>

              {/* ── Gold Divider ── */}
              <div className={styles.goldDivider} />

              {/* ── Voucher Details Band ── */}
              <div className={styles.voucherDetailsBand}>
                <div className={styles.voucherBandInner}>
                  <span className={styles.voucherSectionLabel}>Voucher Details</span>
                  <div className={styles.voucherDetailsRow}>
                    <div className={styles.voucherDetailsLeft}>
                      <p className={styles.voucherNoLabel}>
                        {getDisplayAirPnr() ? 'AIR PNR:' : 'BOOKING REFERENCE:'}
                      </p>
                      <h2 className={styles.voucherNumber}>
                        {getDisplayAirPnr() || voucherDetail?.booking_reference}
                      </h2>
                      <div className={styles.voucherMetaGrid}>
                        {voucherDetail?.order_id && (
                          <div className={styles.voucherMetaItem}>
                            <p className={styles.bookingDetailSmallLabel}>Order ID</p>
                            <p className={styles.bookingDateValue}>{voucherDetail.order_id}</p>
                          </div>
                        )}
                        <div className={styles.voucherMetaItem}>
                          <p className={styles.bookingDetailSmallLabel}>Booking Date</p>
                          <p className={styles.bookingDateValue}>
                            {moment(voucherDetail?.created_at).format('DD MMM YYYY, HH:mm')}
                          </p>
                        </div>
                      </div>
                      <div className={styles.statusBadgeRow}>
                        <span className={`${styles.confirmedBadge} ${voucherDetail?.booking_status === 'cancelled' ? styles.cancelledBadge : ''}`}>
                          Status: {voucherDetail?.booking_status?.toUpperCase()}
                        </span>
                        <span className={`${styles.confirmedBadge} ${voucherDetail?.payment_status === 'pending' ? styles.cancelledBadge : ''}`}>
                          Payment: {voucherDetail?.payment_status?.toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <div className={styles.voucherDetailsDivider} />
                    <div className={styles.voucherDetailsRight}>
                      <p className={styles.bookingDetailsTitle}>BOOKING DETAILS</p>
                      <div className={styles.bookingDetailsList}>
                        <p className={styles.bookingDetailLine}>
                          <span className={styles.bookingDetailLabel}>Lead Passenger</span>
                          <span className={styles.bookingDetailValue}>
                            {voucherDetail?.passenger_details?.[0]?.title?.toUpperCase()}{' '}
                            {voucherDetail?.passenger_details?.[0]?.firstName}{' '}
                            {voucherDetail?.passenger_details?.[0]?.lastName}
                          </span>
                        </p>
                        <p className={styles.bookingDetailLine}>
                          <span className={styles.bookingDetailLabel}>Trip Type</span>
                          <span className={styles.bookingDetailValue}>{getTripTypeLabel()}</span>
                        </p>
                        <p className={styles.bookingDetailLine}>
                          <span className={styles.bookingDetailLabel}>Passengers</span>
                          <span className={styles.bookingDetailValue}>{getTotalPassengers()}</span>
                        </p>
                        <p className={styles.bookingDetailLine}>
                          <span className={styles.bookingDetailLabel}>Email</span>
                          <span className={styles.bookingDetailValue}>
                            {voucherDetail?.email || voucherDetail?.passenger_details?.[0]?.email || '—'}
                          </span>
                        </p>
                        <p className={styles.bookingDetailLine}>
                          <span className={styles.bookingDetailLabel}>Contact</span>
                          <span className={styles.bookingDetailValue}>
                            {voucherDetail?.passenger_details?.[0]?.phone || '—'}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Flight Segments ── */}
              {hasAirlineScheduleChange() && (
                <div className={styles.scheduleUpdateBanner}>
                  <IoWarningOutline size={18} />
                  <div>
                    <p className={styles.scheduleUpdateTitle}>Booking updated by airline</p>
                    <p className={styles.scheduleUpdateText}>
                      This booking has been updated by the airline. You can check the updated details here.
                    </p>
                  </div>
                </div>
              )}
              {getSegmentGroups().length > 0 &&
                getSegmentGroups().map((group, groupIndex) => (
                  <div key={`leg-${groupIndex}`} className={styles.sectionBlock}>
                    <div className={styles.sectionHeader}>
                      <div className="d-flex align-items-center gap-2">
                        <span className={styles.sectionIconWrap}><MdFlight size={13} /></span>
                        {group.displayLabel.toUpperCase()}
                        {group.isCancelled ? (
                          <span className={styles.cancelledBadge}>Cancelled by airline</span>
                        ) : group.isUpdated ? (
                          <span className={styles.updatedBadge}>Updated by airline</span>
                        ) : null}
                      </div>
                      {group.routeLabel && (
                        <span className={styles.sectionHeaderRoute}>{group.routeLabel}</span>
                      )}
                    </div>
                    <div className={styles.segmentsWrapper}>
                        {group.isCancelled && (
                          <div className={styles.cancelledJourneyBox}>
                            This flight was cancelled by the airline. Previous schedule is shown below.
                          </div>
                        )}
                        {group.segments.map((segment, segIndex) => {
                          const pnrInfo = getPnrForSegment(segment);
                          const originalSegment = group.originalSegments?.[segIndex];
                          const nextSegment = group.segments[segIndex + 1];
                          const layoverMins = nextSegment
                            ? getLayoverMinutes(segment, nextSegment)
                            : null;
                          const dep = segment.departure;
                          const arr = segment.arrival;

                          return (
                            <React.Fragment key={segment.segment_key || `${groupIndex}-${segIndex}`}>
                              <div className={styles.flightSegmentCard}>
                                {/* Airline Row */}
                                <div className={styles.airlineRow}>
                                  {segment.airline?.logo_url && (
                                    <img
                                      src={segment.airline.logo_url}
                                      alt={getAirlineName(segment.airline)}
                                      className={styles.airlineLogo}
                                    />
                                  )}
                                  <div className={styles.airlineMeta}>
                                    <p className={styles.airlineNameText}>{getAirlineName(segment.airline)}</p>
                                    <p className={styles.flightNumberText}>
                                      Flight: {getAirlineCode(segment.airline)} {segment.flight_number}
                                      {segment.cabin_class?.name && (
                                        <>&nbsp;|&nbsp;{segment.cabin_class.name}</>
                                      )}
                                      {segment.booking_class?.code && (
                                        <>&nbsp;|&nbsp;Class {segment.booking_class.code}</>
                                      )}
                                      {segment.aircraft && (
                                        <>&nbsp;|&nbsp;Aircraft {segment.aircraft}</>
                                      )}
                                    </p>
                                  </div>
                                  {(pnrInfo?.pnr || pnrInfo?.airPnr) && (
                                    <div className={styles.pnrBadgeWrap}>
                                      <span className={styles.pnrBadge}>
                                        PNR: {pnrInfo.pnr || pnrInfo.airPnr}
                                      </span>
                                      {pnrInfo.airPnr && pnrInfo.airPnr && (
                                        <span className={styles.pnrBadgeSecondary}>
                                          Air PNR: {pnrInfo.airPnr}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {/* Route Grid */}
                                <div className={styles.routeGrid}>
                                  <div className={styles.routeStation}>
                                    <h4 className={styles.routeCity}>{getCityName(dep)}</h4>
                                    <p className={styles.routeAirport}>{getAirportName(dep)}</p>
                                    <p className={styles.routeCode}>
                                      {getAirportCode(dep)}
                                      {dep?.terminal && ` · Terminal ${dep.terminal}`}
                                    </p>
                                    <p className={styles.routeTime}>
                                      {dep?.datetime
                                        ? moment(dep.datetime).format('DD MMM YYYY, HH:mm')
                                        : '—'}
                                    </p>
                                  </div>

                                  <div className={styles.routeArrow}>
                                    <span className={styles.durationLabel}>{formatDuration(getDisplayDuration(segment, originalSegment))}</span>
                                    <div className={styles.arrowLine}>
                                      <MdFlight className={styles.planeIcon} />
                                    </div>
                                    {segment.stops > 0 && (
                                      <span className={styles.stopsLabel}>
                                        {segment.stops} Stop{segment.stops > 1 ? 's' : ''}
                                      </span>
                                    )}
                                  </div>

                                  <div className={`${styles.routeStation} ${styles.routeStationRight}`}>
                                    <h4 className={styles.routeCity}>{getCityName(arr)}</h4>
                                    <p className={styles.routeAirport}>{getAirportName(arr)}</p>
                                    <p className={styles.routeCode}>
                                      {getAirportCode(arr)}
                                      {arr?.terminal && ` · Terminal ${arr.terminal}`}
                                    </p>
                                    <p className={styles.routeTime}>
                                      {arr?.datetime
                                        ? moment(arr.datetime).format('DD MMM YYYY, HH:mm')
                                        : '—'}
                                    </p>
                                  </div>
                                </div>

                                {/* Segment Tickets & Seats */}
                                {voucherDetail?.passenger_details?.length > 0 && (
                                  <div className={styles.segmentMetaRow}>
                                    {voucherDetail.passenger_details.map((passenger, pIdx) => {
                                      const ticketNo = getTicketForSegment(
                                        segment.flight_number,
                                        passenger.passengerIndex || pIdx + 1,
                                        segment,
                                        passenger
                                      );
                                      const seatNo = getSeatForPassenger(passenger, segment.flight_number);
                                      if (!ticketNo && !seatNo) return null;
                                      return (
                                        <div key={pIdx} className={styles.segmentMetaChip}>
                                          <span className={styles.segmentMetaName}>
                                            {passenger.firstName} {passenger.lastName}
                                          </span>
                                          {ticketNo && (
                                            <span className={styles.segmentMetaItem}>
                                              <MdConfirmationNumber size={12} /> E-Ticket: {ticketNo}
                                            </span>
                                          )}
                                          {seatNo && (
                                            <span className={styles.segmentMetaItem}>
                                              <FaChair size={11} /> Seat: {seatNo}
                                            </span>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {/* Baggage */}
                                {(segment?.baggage_info?.adult || segment?.baggage_info?.child || segment?.baggage_info?.infant) && (
                                  <div className={styles.baggageRow}>
                                    <span className={styles.baggageTitle}><MdLuggage size={14} /> Included Baggage:</span>
                                    {segment?.baggage_info?.adult && (
                                      <span className={styles.baggageChip}>
                                        Adult: {segment.baggage_info.adult.cabin} | {segment.baggage_info.adult.checked}
                                      </span>
                                    )}
                                    {segment?.baggage_info?.child && (
                                      <span className={styles.baggageChip}>
                                        Child: {segment.baggage_info.child.cabin} | {segment.baggage_info.child.checked}
                                      </span>
                                    )}
                                    {segment?.baggage_info?.infant && (
                                      <span className={styles.baggageChip}>
                                        Infant: {segment.baggage_info.infant.cabin} | {segment.baggage_info.infant.checked}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Layover — only within same leg */}
                              {layoverMins != null && layoverMins > 0 && (
                                <div className={styles.layoverBanner}>
                                  <span className={styles.layoverDot} />
                                  Layover in {getCityName(arr)} ({getAirportCode(arr)}) — {formatDuration(layoverMins)}
                                </div>
                              )}
                            </React.Fragment>
                          );
                        })}
                        {group.isUpdated && group.originalSegments?.length > 0 && (
                          <div className={styles.previousScheduleBox}>
                            <p className={styles.previousScheduleTitle}>Previous schedule</p>
                            {group.originalSegments.map((segment, idx) => (
                              <div key={segment.segment_key || `orig-${groupIndex}-${idx}`} className={styles.previousScheduleRow}>
                                <span>
                                  {getAirlineCode(segment.airline)} {segment.flight_number}
                                  {' · '}
                                  {getAirportCode(segment.departure)} → {getAirportCode(segment.arrival)}
                                </span>
                                <span>
                                  {formatSegmentWhen(segment.departure)} — {formatSegmentWhen(segment.arrival)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>
                  </div>
                ))}

              {/* ── Passenger Details ── */}
              <div className={styles.sectionBlock}>
                <div className={styles.sectionHeader}>
                  <div className="d-flex align-items-center gap-2">
                    <span className={styles.sectionIconWrap}><FaUser size={13} /></span>
                    PASSENGER DETAILS
                  </div>
                </div>
                <div className={styles.passengerList}>
                  {voucherDetail?.passenger_details?.map((passenger, index) => {
                    const seatLabels = (passenger.seats || [])
                      .filter((s) => s.seatNum)
                      .map((s) => `${s.airline || ''}${s.flightNum}: ${s.seatNum}`)
                      .join(', ');
                    const passengerPnr = passenger.checkIn?.pnr || passenger.pnr;
                    const passengerAirPnr = passenger.checkIn?.airPnr
                    const paxIdx = passenger.passengerIndex || index + 1;

                    return (
                      <div key={index} className={styles.passengerCard}>
                        <div className={styles.passengerCardHeader}>
                          <div className={styles.passengerIdentity}>
                            <span className={styles.passengerIndex}>{index + 1}</span>
                            <div className={styles.passengerNameBlock}>
                              <p className={styles.passengerName}>
                                {passenger.title?.toUpperCase()} {passenger.firstName} {passenger.lastName}
                              </p>
                              <div className={styles.passengerChipRow}>
                                {getEffectiveSegments().map((seg, sIdx) => {
                                  const ticketNo = getTicketForSegment(seg.flight_number, paxIdx, seg, passenger);
                                  if (!ticketNo) return null;
                                  const flightLabel = `${getAirlineCode(seg.airline)}${seg.flight_number}`;
                                  const routeLabel = `${getAirportCode(seg.departure)}→${getAirportCode(seg.arrival)}`;
                                  return (
                                    <span key={sIdx} className={styles.passengerChip}>
                                      E-Ticket ({flightLabel} {routeLabel}): {ticketNo}
                                    </span>
                                  );
                                })}
                                {/* {passengerPnr && (
                                  <span className={styles.passengerChip}>PNR: {passengerPnr}</span>
                                )} */}
                                {/* {passengerAirPnr && (
                                  <span className={styles.passengerChip}>Air PNR: {passengerAirPnr}</span>
                                )} */}
                              </div>
                            </div>
                          </div>
                          {passenger.type && (
                            <span className={styles.typeBadge}>
                              {getPassengerTypeLabel(passenger.type)}
                            </span>
                          )}
                        </div>

                        <div className={styles.passengerMetaCompact}>
                          <span className={styles.passengerMetaCompactItem}>
                            <span className={styles.passengerMetaCompactLabel}>Gender</span>
                            {passenger.gender === 'm' ? 'Male' : passenger.gender === 'f' ? 'Female' : '—'}
                          </span>
                          <span className={styles.passengerMetaCompactItem}>
                            <span className={styles.passengerMetaCompactLabel}>DOB</span>
                            {passenger.dateOfBirth
                              ? moment(passenger.dateOfBirth).format('DD MMM YYYY')
                              : '—'}
                          </span>
                          <span className={styles.passengerMetaCompactItem}>
                            <span className={styles.passengerMetaCompactLabel}>Doc</span>
                            {getCardTypeLabel(passenger.cardType)}
                            {passenger.cardNum ? ` ${passenger.cardNum}` : ''}
                          </span>
                          <span className={styles.passengerMetaCompactItem}>
                            <span className={styles.passengerMetaCompactLabel}>Expiry</span>
                            {passenger.cardExpiredDate
                              ? moment(passenger.cardExpiredDate).format('DD MMM YYYY')
                              : '—'}
                          </span>
                          {seatLabels && (
                            <span className={styles.passengerMetaCompactItem}>
                              <span className={styles.passengerMetaCompactLabel}>Seats</span>
                              {seatLabels}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ── Paid Ancillaries ── */}
              {(hasPaidBaggage || hasPaidSeats) && (
                <div className={styles.sectionBlock}>
                  <div className={styles.sectionHeader}>
                    <div className="d-flex align-items-center gap-2">
                      <span className={styles.sectionIconWrap}><MdLuggage size={13} /></span>
                      ADDITIONAL SERVICES
                    </div>
                  </div>
                  <div className={styles.ancillaryWrapper}>
                    {hasPaidBaggage && (
                      <div className={styles.ancillaryGroup}>
                        <p className={styles.ancillaryGroupTitle}>Extra Baggage</p>
                        <div className={styles.ancillaryGrid}>
                          {paidAncillaries.baggage.map((bag, idx) => (
                            <div key={idx} className={styles.ancillaryCard}>
                              <div className={styles.ancillaryCardTop}>
                                <span className={styles.ancillaryName}>
                                  {bag.passenger?.first_name} {bag.passenger?.last_name}
                                </span>
                              </div>
                              <p className={styles.ancillaryDesc}>
                                {bag.description || `Checked baggage ${bag.baggage_weight || ''}`.trim()}
                              </p>
                              {bag.journeys?.length > 0 && (
                                <p className={styles.ancillaryMeta}>
                                  Applies to:{' '}
                                  {bag.journeys
                                    .map((j) => `${j.airline}${j.flightNum} (${j.departure}→${j.arrival})`)
                                    .join(', ')}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {hasPaidSeats && (
                      <div className={styles.ancillaryGroup}>
                        <p className={styles.ancillaryGroupTitle}>Seat Selection</p>
                        <div className={styles.ancillaryGrid}>
                          {paidAncillaries.seat.map((seat, idx) => (
                            <div key={idx} className={styles.ancillaryCard}>
                              <div className={styles.ancillaryCardTop}>
                                <span className={styles.ancillaryName}>
                                  {seat.passenger?.first_name} {seat.passenger?.last_name} — Seat {seat.seat_name}
                                </span>
                              </div>
                              {seat.segment && (
                                <p className={styles.ancillaryMeta}>
                                  {seat.segment.airline}{seat.segment.flightNum}{' '}
                                  ({seat.segment.departure}→{seat.segment.arrival})
                                  {seat.characteristics?.length > 0 && (
                                    <> · {seat.characteristics.join(', ')}</>
                                  )}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── Important Information ── */}
              <div className={styles.importantSection}>
                <p className={styles.importantTitle}>IMPORTANT INFORMATION</p>
                <div className={styles.importantDivider} />
                <ul className={styles.importantList}>
                  <li>Please arrive at the airport at least 3 hours before international flights and 2 hours before domestic flights.</li>
                  <li>Valid passport and visa (if required) must be presented at check-in.</li>
                  <li>Check-in closes 60 minutes before international flights and 45 minutes before domestic flights.</li>
                  <li>Baggage allowance is subject to the airline’s terms and conditions.</li>
                  <li>This is an electronic ticket. No paper ticket is required for travel.</li>
                  <li>Please keep this voucher and your booking reference (PNR) handy for check-in and airport assistance.</li>
                </ul>
              </div>

              {/* ── Company Footer Image ── */}
              {voucherDetail?.client?.footer_image && (
                <Image
                  src={voucherDetail.client.footer_image}
                  height={150}
                  width={1000}
                  className="w-100 h-auto d-block"
                  quality={100}
                  alt="Company Footer"
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Action Buttons ── */}
      {!isLoading && !errorMessage && (
        <div className={`container px-0 ${styles.confirmationWrapper}`}>
          <div className={styles.actionRow}>
            <button className={styles.btnPrimary} onClick={handlePrint}>
              <FaPrint size={14} />
              Print Voucher
            </button>
            <Link href={`/flights/invoice/${voucherDetail?.booking_reference}`} style={{ textDecoration: 'none' }}>
              <button className={styles.btnGold}>
                <FaFileInvoice size={14} />
                View Invoice
              </button>
            </Link>
            <Link href='/' style={{ textDecoration: 'none' }}>
              <button className={styles.btnOutline}>
                <FaHome size={14} />
                Go Home
              </button>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
