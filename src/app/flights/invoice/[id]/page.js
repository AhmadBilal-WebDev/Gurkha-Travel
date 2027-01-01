'use client'
import React, { useRef, useEffect, useState } from 'react'
import styles from '../../../hotels/invoice/[id]/Invoice.module.css'
import VoucherStyles from '../../voucher/[id]/voucher.module.css'
import localStyles from './local.module.css'
import './print.css'
import moment from 'moment'
import { FaFileInvoice, FaHome, FaPhone, FaEnvelope, FaGlobe, FaChair } from 'react-icons/fa'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import FlightBookingDetailLoader from '@/components/Loader/FlightBookinfDetailLoader'
import Image from 'next/image'
import { PiDownloadSimpleThin } from 'react-icons/pi'
import { Tooltip } from '@mantine/core'
import { MdFlight, MdLuggage, MdConfirmationNumber } from 'react-icons/md'
import { IoWarningOutline } from 'react-icons/io5'
import { groupSegments } from '@/components/Flights/Checkout/flightHelpers'

export default function page() {
  const voucherRef = useRef()
  const { id } = useParams()
  const [voucherDetail, setVoucherDetail] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const originalTitleRef = useRef('')

  const getPrintFileName = () => {
    const ref = String(voucherDetail?.booking_reference || id || 'flight')
      .replace(/[\\/:*?"<>|]+/g, '-')
      .trim()
    const lead = voucherDetail?.passenger_details?.[0]
    const leadName = [lead?.firstName, lead?.lastName]
      .filter(Boolean)
      .join(' ')
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
    return `${ref}${leadName ? `-${leadName}` : ''}-Invoice`
  }

  const handlePrint = () => {
    if (!originalTitleRef.current) originalTitleRef.current = document.title
    document.title = getPrintFileName()
    window.print()
  }

  useEffect(() => { fetchDetails() }, [id])

  useEffect(() => {
    originalTitleRef.current = document.title
    const onBeforePrint = () => {
      if (!originalTitleRef.current) originalTitleRef.current = document.title
      document.title = getPrintFileName()
    }
    const onAfterPrint = () => {
      if (originalTitleRef.current) document.title = originalTitleRef.current
    }
    window.addEventListener('beforeprint', onBeforePrint)
    window.addEventListener('afterprint', onAfterPrint)
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint)
      window.removeEventListener('afterprint', onAfterPrint)
    }
  }, [id, voucherDetail?.booking_reference, voucherDetail?.passenger_details])

  const fetchDetails = async () => {
    setIsLoading(true)
    try {
      const responses = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flights/booking/details`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking_reference: id }),
      })
      const res = await responses.json()
      setIsLoading(false)
      if (res.success) {
        setVoucherDetail(res?.data)
      } else {
        setErrorMessage(res?.message)
      }
    } catch (err) {
      setIsLoading(false)
      console.error('Error fetching flight details:', err)
    }
  };

  const getCityName = (point) => point?.city || point?.airport_code || point?.iata_code || ''
  const getAirportName = (point) => point?.airport_name || point?.name || point?.airport_code || point?.iata_code || ''
  const getAirportCode = (point) => point?.airport_code || point?.iata_code || ''
  const getAirlineName = (airline) => airline?.name || airline?.code || airline?.iata_code || ''
  const getAirlineCode = (airline) => airline?.code || airline?.iata_code || ''

  const getTotalPassengers = () => {
    if (!voucherDetail?.passenger_counts) return ''
    const { adults = 0, children = 0, infants = 0 } = voucherDetail.passenger_counts
    const parts = []
    if (adults > 0) parts.push(`${adults} Adult${adults > 1 ? 's' : ''}`)
    if (children > 0) parts.push(`${children} Child${children > 1 ? 'ren' : ''}`)
    if (infants > 0) parts.push(`${infants} Infant${infants > 1 ? 's' : ''}`)
    return parts.join(', ')
  };

  const getInvoiceCurrency = () =>
    voucherDetail?.pricing?.display_currency ||
    voucherDetail?.pricing?.currency ||
    ''

  function convertToCustomerCurrency(price, sourceCurrency) {
    const pricing = voucherDetail?.pricing
    const displayCurrency = getInvoiceCurrency()
    if (price == null || price === '') return Number(0).toFixed(2)

    const fromCurrency =
      sourceCurrency || pricing?.supplier_currency || ''

    // Already in invoice/display currency — no conversion
    if (fromCurrency && displayCurrency && fromCurrency === displayCurrency) {
      return Number(price).toFixed(2)
    }

    if (!pricing?.supplier_to_display_rate) return Number(price || 0).toFixed(2)
    return (Number(price) * Number(pricing.supplier_to_display_rate)).toFixed(2)
  };

  const getDisplayTotal = () => {
    const total =
      voucherDetail?.pricing?.amount_in_display_currency ??
      voucherDetail?.pricing?.amount ??
      0
    return Number(total).toFixed(2)
  };

  const formatDuration = (minutes) => {
    if (!minutes && minutes !== 0) return '—'
    const mins = Number(minutes)
    return `${Math.floor(mins / 60)}h ${mins % 60}m`
  };

  const getTripTypeLabel = () => {
    const t = voucherDetail?.flight_details?.trip_type
    if (t === 'one_way') return 'One Way Flight'
    if (t === 'return') return 'Return Flight'
    if (t === 'multi_city' || t === 'multicity') return 'Multi City Flight'
    return 'Flight Details'
  };

  const getChangeFlightJourneys = () => {
    const list = voucherDetail?.changed_segments?.changeFlightList
    if (!Array.isArray(list)) return []
    return list.filter((journey) => journey && Array.isArray(journey.segments))
  }

  const hasAirlineScheduleChange = () => getChangeFlightJourneys().length > 0

  const formatGroupMeta = (group, idx) => {
    let displayLabel = group.label || `Flight ${idx + 1}`
    if (displayLabel === 'Departure') displayLabel = 'Departure Flight'
    if (displayLabel === 'Return') displayLabel = 'Return Flight'

    const first = group.segments?.[0]?.departure
    const last = group.segments?.[group.segments.length - 1]?.arrival
    const routeLabel =
      first && last
        ? `${getCityName(first)} (${getAirportCode(first)}) → ${getCityName(last)} (${getAirportCode(last)})`
        : ''

    return { ...group, displayLabel, routeLabel }
  }

  const getOriginalSegmentGroups = () => {
    const groups = groupSegments({
      segments: voucherDetail?.segments || [],
      trip_type: voucherDetail?.flight_details?.trip_type,
      search_criteria:
        voucherDetail?.flight_details?.search_criteria ||
        voucherDetail?.search_criteria,
    })

    return groups.map((group, idx) => formatGroupMeta(group, idx))
  }

  const getSegmentGroups = () => {
    const originalGroups = getOriginalSegmentGroups()
    const changeJourneys = getChangeFlightJourneys()
    if (!changeJourneys.length) return originalGroups

    const usedSeq = new Set()
    const merged = originalGroups.map((group, idx) => {
      const journeySeq = String(idx + 1)
      const change = changeJourneys.find((journey) => String(journey.journey_seq) === journeySeq)
      if (!change) {
        return { ...group, originalSegments: group.segments, isUpdated: false }
      }

      usedSeq.add(journeySeq)
      return formatGroupMeta(
        {
          ...group,
          segments: change.segments,
          originalSegments: group.segments,
          isUpdated: true,
          isCancelled: change.segments.length === 0,
        },
        idx
      )
    })

    changeJourneys.forEach((change) => {
      const journeySeq = String(change.journey_seq || '')
      if (!journeySeq || usedSeq.has(journeySeq)) return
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
      )
    })

    return merged
  }

  const getEffectiveSegments = () => getSegmentGroups().flatMap((group) => group.segments || []);

  const getPassengerTypeLabel = (type) => {
    if (!type) return ''
    if (type === 'adult' || type === 'ADT') return 'Adult'
    if (type === 'child' || type === 'CHD') return 'Child'
    if (type === 'infant' || type === 'infant_without_seat' || type === 'INF') return 'Infant'
    return type.charAt(0).toUpperCase() + type.slice(1)
  };

  const getCardTypeLabel = (cardType) => {
    if (!cardType) return '—'
    const type = String(cardType).toLowerCase()
    if (type === 'p' || type === 'passport') return 'Passport'
    if (type === 'n' || type === 'id' || type === 'id_card') return 'ID Card'
    if (type === 'o' || type === 'other') return 'Other'
    return cardType
  };

  const getChangedPnrList = () =>
    Array.isArray(voucherDetail?.changed_pnr_list) ? voucherDetail.changed_pnr_list.filter(Boolean) : []

  const hasChangedPnrList = () => getChangedPnrList().length > 0

  const normalizeFlightNum = (value) => String(value || '').replace(/\s+/g, '').toUpperCase()

  const flightNumsMatch = (pnrFlightNum, segment) => {
    const pnrNum = normalizeFlightNum(pnrFlightNum)
    const segNum = normalizeFlightNum(segment?.flight_number)
    const airline = normalizeFlightNum(getAirlineCode(segment?.airline))
    if (!pnrNum || !segNum) return false
    return pnrNum === segNum || pnrNum === `${airline}${segNum}` || pnrNum.endsWith(segNum)
  }

  const routeMatchesSegment = (pnrItem, segment) => {
    const dep = String(getAirportCode(segment?.departure) || '').toUpperCase()
    const arr = String(getAirportCode(segment?.arrival) || '').toUpperCase()
    return (
      String(pnrItem?.departure || '').toUpperCase() === dep &&
      String(pnrItem?.arrival || '').toUpperCase() === arr
    )
  }

  const findPnrInList = (list, segment) => {
    if (!Array.isArray(list) || !list.length || !segment) return null
    return (
      list.find((item) => routeMatchesSegment(item, segment)) ||
      list.find((item) => flightNumsMatch(item.flightNum, segment)) ||
      null
    )
  }

  const getPnrForFlight = (flightNum) => {
    const lists = hasChangedPnrList()
      ? [getChangedPnrList(), voucherDetail?.pnr_list]
      : [voucherDetail?.pnr_list]

    for (const list of lists) {
      const match = (list || []).find((item) => {
        const pnrNum = normalizeFlightNum(item?.flightNum)
        const target = normalizeFlightNum(flightNum)
        return pnrNum === target || pnrNum.endsWith(target)
      })
      if (match) return match
    }
    return null
  }

  const getPnrForSegment = (segment) => {
    if (hasChangedPnrList()) {
      const changedMatch = findPnrInList(getChangedPnrList(), segment)
      if (changedMatch) return changedMatch
    }
    return findPnrInList(voucherDetail?.pnr_list, segment) || getPnrForFlight(segment?.flight_number)
  }

  const getDisplayAirPnr = () => {
    if (hasChangedPnrList()) {
      const changedAirPnr = getChangedPnrList().find((item) => item?.airPnr || item?.pnr)
      if (changedAirPnr) return changedAirPnr.airPnr || changedAirPnr.pnr
    }
    return voucherDetail?.air_pnr || ''
  }

  const namesMatch = (left, right) =>
    String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase()

  const getSeatForPassenger = (passenger, flightNum) => {
    return passenger?.seats?.find(
      (s) => String(s.flightNum) === String(flightNum) && s.seatNum
    )?.seatNum || ''
  };

  const getTicketForSegment = (flightNum, passengerIndex, segment, passenger) => {
    const pnr = segment ? getPnrForSegment(segment) : getPnrForFlight(flightNum)
    const tickets = Array.isArray(pnr?.ticketNums) ? pnr.ticketNums : []
    if (!tickets.length) return ''

    const byIndex = tickets.find(
      (ticket) => ticket?.passengerIndex != null && Number(ticket.passengerIndex) === Number(passengerIndex)
    )
    if (byIndex?.ticketNum) return byIndex.ticketNum

    if (passenger) {
      const byName = tickets.find(
        (ticket) =>
          namesMatch(ticket.firstName, passenger.firstName) &&
          namesMatch(ticket.lastName, passenger.lastName)
      )
      if (byName?.ticketNum) return byName.ticketNum

      const byCard = passenger.cardNum
        ? tickets.find((ticket) => ticket.cardNum && String(ticket.cardNum) === String(passenger.cardNum))
        : null
      if (byCard?.ticketNum) return byCard.ticketNum

      const byBirthday = passenger.dateOfBirth
        ? tickets.find((ticket) => ticket.birthday && String(ticket.birthday) === String(passenger.dateOfBirth))
        : null
      if (byBirthday?.ticketNum) return byBirthday.ticketNum
    }

    if (
      tickets.length === 1 &&
      tickets[0]?.ticketNum &&
      (voucherDetail?.passenger_details || []).length === 1
    ) {
      return tickets[0].ticketNum
    }

    return ''
  }

  const getLayoverMinutes = (currentSeg, nextSeg) => {
    if (!currentSeg?.arrival?.datetime || !nextSeg?.departure?.datetime) return null
    return moment(nextSeg.departure.datetime).diff(moment(currentSeg.arrival.datetime), 'minutes')
  }

  const formatSegmentWhen = (point) =>
    point?.datetime ? moment(point.datetime).format('DD MMM YYYY, HH:mm') : '—'

  const getClockMinutes = (departure, arrival) => {
    if (!departure?.datetime || !arrival?.datetime) return null
    const mins = moment(arrival.datetime).diff(moment(departure.datetime), 'minutes')
    return Number.isFinite(mins) ? mins : null
  }

  const getDisplayDuration = (segment, originalSegment) => {
    if (segment?.departure?.timestamp && segment?.arrival?.timestamp) {
      const mins = Math.round((Number(segment.arrival.timestamp) - Number(segment.departure.timestamp)) / 60000)
      if (mins > 0) return mins
    }

    const updatedClock = getClockMinutes(segment?.departure, segment?.arrival)
    const originalClock = getClockMinutes(originalSegment?.departure, originalSegment?.arrival)
    if (
      updatedClock != null &&
      originalClock != null &&
      originalSegment?.duration != null &&
      Number.isFinite(Number(originalSegment.duration))
    ) {
      const timezoneOffset = originalClock - Number(originalSegment.duration)
      const inferred = updatedClock - timezoneOffset
      if (inferred > 0) return inferred
    }

    return segment?.duration
  }

  const paidAncillaries = voucherDetail?.baggage_info?.paid
  const hasPaidBaggage = paidAncillaries?.baggage?.length > 0
  const hasPaidSeats = paidAncillaries?.seat?.length > 0

  const matchPassengerName = (passenger, firstName, lastName) => {
    const pFirst = String(passenger?.firstName || '').trim().toLowerCase()
    const pLast = String(passenger?.lastName || '').trim().toLowerCase()
    const aFirst = String(firstName || '').trim().toLowerCase()
    const aLast = String(lastName || '').trim().toLowerCase()
    return pFirst === aFirst && pLast === aLast
  };

  const getPassengerBaggage = (passenger) => {
    return (paidAncillaries?.baggage || []).filter((bag) =>
      matchPassengerName(passenger, bag.passenger?.first_name, bag.passenger?.last_name)
    )
  };

  const getPassengerSeatLabels = (passenger) => {
    const fromPassengerSeats = (passenger.seats || [])
      .filter((s) => s.seatNum)
      .map((s) => `${s.airline || ''}${s.flightNum}: ${s.seatNum}`)

    if (fromPassengerSeats.length) return fromPassengerSeats.join(', ')

    return (paidAncillaries?.seat || [])
      .filter((seat) =>
        matchPassengerName(passenger, seat.passenger?.first_name, seat.passenger?.last_name)
      )
      .map((seat) => {
        const flight = seat.segment
          ? `${seat.segment.airline || ''}${seat.segment.flightNum}`
          : ''
        return flight ? `${flight}: ${seat.seat_name}` : seat.seat_name
      })
      .filter(Boolean)
      .join(', ')
  };

  const leadPassenger = voucherDetail?.passenger_details?.[0]

  if (isLoading) {
    return (
      <div className={styles.invoicecontainerwrap}>
        <div className={styles.invoicecontainer}>
          <div className={`${styles.themeholyinvoice} p-3`}><FlightBookingDetailLoader /></div>
        </div>
      </div>
    )
  };

  if (errorMessage || !voucherDetail) {
    return (
      <div className={styles.invoicecontainerwrap}>
        <div className={styles.invoicecontainer}>
          <div className="alert alert-danger">{errorMessage || 'Failed to load invoice details'}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="flight-invoice-print">
      <div className={styles.invoicecontainerwrap}>
        <div className={styles.invoicecontainer}>

          {/* ── Action buttons ── */}
          <div className={styles.invoiceprintbutton}>
            <Tooltip label='Print Invoice' color="blue">
              <div onClick={handlePrint} className="bg-primary-subtle cursor-pointer p-2 text-primary rounded">
                <PiDownloadSimpleThin size={25} />
              </div>
            </Tooltip>
            <Tooltip label='View Voucher' color="teal">
              <Link href={`/flights/voucher/${voucherDetail.booking_reference}`}>
                <div className="bg-info-subtle cursor-pointer p-2 text-info rounded mt-2">
                  <FaFileInvoice size={22} />
                </div>
              </Link>
            </Tooltip>
            <Tooltip label='Go Home' color="green">
              <Link href='/'>
                <div className="bg-success-subtle cursor-pointer p-2 text-success rounded mt-2">
                  <FaHome size={25} />
                </div>
              </Link>
            </Tooltip>
          </div>

          <div ref={voucherRef} id="invoice" className={styles.themeholyinvoice}>

            {/* ── HEADER ── */}
            <div className={styles.invHeader}>
              <div className={styles.invHeaderLeft}>
                <div className={`${styles.invHeaderLogo} text-center`}>
                  <Image src='/images/logoblack.png' height={100} width={150} className="h-auto" quality={100} alt="Logo" />
                </div>
                <div className={styles.invHeaderMeta}>
                  <span>Date: <b>{moment(voucherDetail?.created_at).format('DD-MM-YYYY')}</b></span>
                  <span>
                    {getDisplayAirPnr() ? 'Air PNR' : 'Ref'}:{' '}
                    <b>{getDisplayAirPnr() || voucherDetail?.booking_reference}</b>
                  </span>
                </div>
                <div className={styles.invHeaderTitle}>INVOICE</div>
              </div>

              <div className={styles.invHeaderRight}>
                <div className={styles.invBookingFor}>Booking For:</div>
                <div className={styles.invGuestName}>
                  {leadPassenger?.title && `${leadPassenger.title}. `}
                  {leadPassenger?.firstName} {leadPassenger?.lastName}
                </div>
                <div className={styles.invHeaderDivider}></div>
                <div className={styles.invContactInfo}>
                  {voucherDetail?.email && <p>{voucherDetail.email}</p>}
                  {leadPassenger?.phone && <p>{leadPassenger.phone}</p>}
                  <p>{leadPassenger.gender === 'm' ? ' Male' : ' Female'}</p>
                </div>
                <div className={styles.invHeaderDivider}></div>
                <div className={styles.invStatusRow}>
                  <span className={`${styles.invStatusBadge} ${voucherDetail?.booking_status === 'confirmed' ? styles.confirmedStatus : voucherDetail?.booking_status === 'cancelled' ? styles.cancelledStatus : styles.pandingStatus}`}>
                   STATUS: {voucherDetail?.booking_status?.toUpperCase()}
                  </span>
                  <span className={`${styles.invStatusBadge} ${voucherDetail?.payment_status === 'paid' ? styles.confirmedStatus : voucherDetail?.payment_status === 'pending' ? styles.pandingStatus : styles.cancelledStatus} mt-1`}>
                    PAYMENT: {voucherDetail?.payment_status?.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            {/* ── CONTENT ── */}
            <div className={styles.downloadinner}>

              <div className={`${styles.accomBlock} mb-3`}>
                <div className={`${styles.accomHeader} ${localStyles.flightDetailsHeader}`}>
                  <span className={styles.accomTitle}>• Flight Details</span>
                  <span className={`${styles.accomCity} ${localStyles.flightTripType}`}>
                    {getTripTypeLabel().toUpperCase()}
                  </span>
                </div>
              </div>

              {/* ── Flight Segments ── */}
              {hasAirlineScheduleChange() && (
                <div className={`${VoucherStyles.scheduleUpdateBanner} mb-3`}>
                  <IoWarningOutline size={18} />
                  <div>
                    <p className={VoucherStyles.scheduleUpdateTitle}>Booking updated by airline</p>
                    <p className={VoucherStyles.scheduleUpdateText}>
                      This booking has been updated by the airline. You can check the updated details here.
                    </p>
                  </div>
                </div>
              )}
              {getSegmentGroups().length > 0 &&
                getSegmentGroups().map((group, groupIndex) => (
                  <div key={`leg-${groupIndex}`} className={`${VoucherStyles.sectionBlock} mb-3`}>
                    <div className={VoucherStyles.sectionHeader}>
                      <div className="d-flex align-items-center gap-2">
                        <span className={VoucherStyles.sectionIconWrap}><MdFlight size={13} /></span>
                        {group.displayLabel.toUpperCase()}
                        {group.isCancelled ? (
                          <span className={VoucherStyles.cancelledBadge}>Cancelled by airline</span>
                        ) : group.isUpdated ? (
                          <span className={VoucherStyles.updatedBadge}>Updated by airline</span>
                        ) : null}
                      </div>
                      {group.routeLabel && (
                        <span className={VoucherStyles.sectionHeaderRoute}>{group.routeLabel}</span>
                      )}
                    </div>
                    <div className={`${VoucherStyles.segmentsWrapper} p-0`}>
                        {group.isCancelled && (
                          <div className={VoucherStyles.cancelledJourneyBox}>
                            This flight was cancelled by the airline. Previous schedule is shown below.
                          </div>
                        )}
                        {group.segments.map((segment, segIndex) => {
                          const dep = segment.departure
                          const arr = segment.arrival
                          const pnrInfo = getPnrForSegment(segment)
                          const originalSegment = group.originalSegments?.[segIndex]
                          const nextSegment = group.segments[segIndex + 1]
                          const layoverMins = nextSegment
                            ? getLayoverMinutes(segment, nextSegment)
                            : null

                          return (
                            <React.Fragment key={segment.segment_key || `${groupIndex}-${segIndex}`}>
                              <div className={VoucherStyles.flightSegmentCard}>
                                <div className={VoucherStyles.airlineRow}>
                                  {segment.airline?.logo_url && (
                                    <img
                                      src={segment.airline.logo_url}
                                      alt={getAirlineName(segment.airline)}
                                      className={VoucherStyles.airlineLogo}
                                    />
                                  )}
                                  <div className={VoucherStyles.airlineMeta}>
                                    <p className={VoucherStyles.airlineNameText}>{getAirlineName(segment.airline)}</p>
                                    <p className={VoucherStyles.flightNumberText}>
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
                                    <div className={VoucherStyles.pnrBadgeWrap}>
                                      <span className={VoucherStyles.pnrBadge}>
                                        PNR: {pnrInfo.pnr || pnrInfo.airPnr}
                                      </span>
                                      {pnrInfo.airPnr && (
                                        <span className={VoucherStyles.pnrBadgeSecondary}>
                                          Air PNR: {pnrInfo.airPnr}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>

                                <div className={VoucherStyles.routeGrid}>
                                  <div className={VoucherStyles.routeStation}>
                                    <h4 className={VoucherStyles.routeCity}>{getCityName(dep)}</h4>
                                    <p className={VoucherStyles.routeAirport}>{getAirportName(dep)}</p>
                                    <p className={VoucherStyles.routeCode}>
                                      {getAirportCode(dep)}
                                      {dep?.terminal && ` · Terminal ${dep.terminal}`}
                                    </p>
                                    <p className={VoucherStyles.routeTime}>
                                      {dep?.datetime
                                        ? moment(dep.datetime).format('DD MMM YYYY, HH:mm')
                                        : '—'}
                                    </p>
                                  </div>

                                  <div className={VoucherStyles.routeArrow}>
                                    <span className={VoucherStyles.durationLabel}>{formatDuration(getDisplayDuration(segment, originalSegment))}</span>
                                    <div className={VoucherStyles.arrowLine}>
                                      <MdFlight className={VoucherStyles.planeIcon} />
                                    </div>
                                  </div>

                                  <div className={`${VoucherStyles.routeStation} ${VoucherStyles.routeStationRight}`}>
                                    <h4 className={VoucherStyles.routeCity}>{getCityName(arr)}</h4>
                                    <p className={VoucherStyles.routeAirport}>{getAirportName(arr)}</p>
                                    <p className={VoucherStyles.routeCode}>
                                      {getAirportCode(arr)}
                                      {arr?.terminal && ` · Terminal ${arr.terminal}`}
                                    </p>
                                    <p className={VoucherStyles.routeTime}>
                                      {arr?.datetime
                                        ? moment(arr.datetime).format('DD MMM YYYY, HH:mm')
                                        : '—'}
                                    </p>
                                  </div>
                                </div>

                                {voucherDetail?.passenger_details?.length > 0 && (
                                  <div className={VoucherStyles.segmentMetaRow}>
                                    {voucherDetail.passenger_details.map((passenger, pIdx) => {
                                      const ticketNo = getTicketForSegment(
                                        segment.flight_number,
                                        passenger.passengerIndex || pIdx + 1,
                                        segment,
                                        passenger
                                      )
                                      const seatNo = getSeatForPassenger(passenger, segment.flight_number)
                                      if (!ticketNo && !seatNo) return null
                                      return (
                                        <div key={pIdx} className={VoucherStyles.segmentMetaChip}>
                                          <span className={VoucherStyles.segmentMetaName}>
                                            {passenger.firstName} {passenger.lastName}
                                          </span>
                                          {ticketNo && (
                                            <span className={VoucherStyles.segmentMetaItem}>
                                              <MdConfirmationNumber size={12} /> E-Ticket: {ticketNo}
                                            </span>
                                          )}
                                          {seatNo && (
                                            <span className={VoucherStyles.segmentMetaItem}>
                                              <FaChair size={11} /> Seat: {seatNo}
                                            </span>
                                          )}
                                        </div>
                                      )
                                    })}
                                  </div>
                                )}

                                {(segment?.baggage_info?.adult || segment?.baggage_info?.child || segment?.baggage_info?.infant) && (
                                  <div className={VoucherStyles.baggageRow}>
                                    <span className={VoucherStyles.baggageTitle}><MdLuggage size={14} /> Baggage:</span>
                                    {segment?.baggage_info?.adult && (
                                      <span className={VoucherStyles.baggageChip}>
                                        Adult: {segment.baggage_info.adult.cabin} | {segment.baggage_info.adult.checked}
                                      </span>
                                    )}
                                    {segment?.baggage_info?.child && (
                                      <span className={VoucherStyles.baggageChip}>
                                        Child: {segment.baggage_info.child.cabin} | {segment.baggage_info.child.checked}
                                      </span>
                                    )}
                                    {segment?.baggage_info?.infant && (
                                      <span className={VoucherStyles.baggageChip}>
                                        Infant: {segment.baggage_info.infant.cabin} | {segment.baggage_info.infant.checked}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              {layoverMins != null && layoverMins > 0 && (
                                <div className={VoucherStyles.layoverBanner}>
                                  <span className={VoucherStyles.layoverDot} />
                                  Layover in {getCityName(arr)} ({getAirportCode(arr)}) — {formatDuration(layoverMins)}
                                </div>
                              )}
                            </React.Fragment>
                          )
                        })}
                        {group.isUpdated && group.originalSegments?.length > 0 && (
                          <div className={VoucherStyles.previousScheduleBox}>
                            <p className={VoucherStyles.previousScheduleTitle}>Previous schedule</p>
                            {group.originalSegments.map((segment, idx) => (
                              <div key={segment.segment_key || `orig-${groupIndex}-${idx}`} className={VoucherStyles.previousScheduleRow}>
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

              {/* ── PASSENGER DETAILS ── */}
              {voucherDetail?.passenger_details?.length > 0 && (
                <div className={`${styles.accomBlock} mb-3 mt-3`}>
                  <div className={styles.accomHeader}>
                    <span className={styles.accomTitle}>• Passenger Details</span>
                    <span className={styles.accomCity}>{getTotalPassengers()}</span>
                  </div>
                  <div className={styles.accomDivider}></div>
                  <div className={localStyles.passengerList}>
                    {voucherDetail.passenger_details.map((passenger, index) => {
                      const passengerPnr = passenger.checkIn?.pnr || passenger.pnr
                      const passengerAirPnr = passenger.checkIn?.airPnr
                      const paxIdx = passenger.passengerIndex || index + 1
                      const contactParts = [passenger.email, passenger.phone].filter(Boolean)
                      const seatLabels = getPassengerSeatLabels(passenger)
                      const passengerBags = getPassengerBaggage(passenger)
                      const baggageLabel = passengerBags
                        .map((bag) => bag.description || `Checked baggage ${bag.baggage_weight || ''}`.trim())
                        .filter(Boolean)
                        .join(', ')

                      return (
                        <div key={index} className={localStyles.passengerCard}>
                          <div className={localStyles.passengerCardHeader}>
                            <div className={localStyles.passengerIdentity}>
                              <span className={localStyles.passengerIndex}>{index + 1}</span>
                              <div className={localStyles.passengerNameBlock}>
                                <p className={localStyles.passengerName}>
                                  {passenger.title?.toUpperCase()} {passenger.firstName} {passenger.lastName}
                                </p>
                                <div className={localStyles.passengerChipRow}>
                                  {getEffectiveSegments().map((seg, sIdx) => {
                                    const ticketNo = getTicketForSegment(seg.flight_number, paxIdx, seg, passenger)
                                    if (!ticketNo) return null
                                    const flightLabel = `${getAirlineCode(seg.airline)}${seg.flight_number}`
                                    const routeLabel = `${getAirportCode(seg.departure)}→${getAirportCode(seg.arrival)}`
                                    return (
                                      <span key={sIdx} className={localStyles.passengerChip}>
                                        E-Ticket ({flightLabel} {routeLabel}): {ticketNo}
                                      </span>
                                    )
                                  })}
                                  {/* {passengerPnr && (
                                    <span className={localStyles.passengerChip}>PNR: {passengerPnr}</span>
                                  )}
                                  {passengerAirPnr && (
                                    <span className={localStyles.passengerChip}>Air PNR: {passengerAirPnr}</span>
                                  )} */}
                                </div>
                              </div>
                            </div>
                            {passenger.type && (
                              <span className={localStyles.typeBadge}>
                                {getPassengerTypeLabel(passenger.type)}
                              </span>
                            )}
                          </div>

                          <div className={localStyles.passengerMetaGrid}>
                            <div className={localStyles.metaItem}>
                              <span className={localStyles.metaLabel}>Gender</span>
                              <span className={localStyles.metaValue}>
                                {passenger.gender === 'm' ? 'Male' : passenger.gender === 'f' ? 'Female' : '—'}
                              </span>
                            </div>
                            <div className={localStyles.metaItem}>
                              <span className={localStyles.metaLabel}>Date of Birth</span>
                              <span className={localStyles.metaValue}>
                                {passenger.dateOfBirth
                                  ? moment(passenger.dateOfBirth).format('DD MMM YYYY')
                                  : '—'}
                              </span>
                            </div>
                            <div className={localStyles.metaItem}>
                              <span className={localStyles.metaLabel}>Document Type</span>
                              <span className={localStyles.metaValue}>
                                {getCardTypeLabel(passenger.cardType)}
                              </span>
                            </div>
                            <div className={localStyles.metaItem}>
                              <span className={localStyles.metaLabel}>Doc. Number</span>
                              <span className={localStyles.metaValue}>
                                {passenger.cardNum || '—'}
                              </span>
                            </div>
                            <div className={localStyles.metaItem}>
                              <span className={localStyles.metaLabel}>Expiry</span>
                              <span className={localStyles.metaValue}>
                                {passenger.cardExpiredDate
                                  ? moment(passenger.cardExpiredDate).format('DD MMM YYYY')
                                  : '—'}
                              </span>
                            </div>
                            <div className={localStyles.metaItem}>
                              <span className={localStyles.metaLabel}>Contact</span>
                              <span className={`${localStyles.metaValue} ${!contactParts.length ? localStyles.metaValueMuted : ''}`}>
                                {contactParts.length ? contactParts.join(' · ') : '—'}
                              </span>
                            </div>
                            {seatLabels && (
                              <div className={localStyles.metaItem}>
                                <span className={localStyles.metaLabel}>Seats</span>
                                <span className={localStyles.metaValue}>{seatLabels}</span>
                              </div>
                            )}
                            {baggageLabel && (
                              <div className={localStyles.metaItem}>
                                <span className={localStyles.metaLabel}>Extra Baggage</span>
                                <span className={localStyles.metaValue}>{baggageLabel}</span>
                              </div>
                            )}
                          </div>

                          {passengerBags.length > 0 && (
                            <div className={localStyles.passengerExtras}>
                              {passengerBags.map((bag, bagIdx) => (
                                <div key={bagIdx} className={localStyles.extraChip}>
                                  <MdLuggage size={13} />
                                  <span>
                                    {bag.description || `Checked baggage ${bag.baggage_weight || ''}`.trim()}
                                    {bag.journeys?.length > 0 && (
                                      <> — {bag.journeys.map((j) => `${j.airline}${j.flightNum}`).join(', ')}</>
                                    )}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* ── ADDITIONAL SERVICES ── */}
              {(hasPaidBaggage || hasPaidSeats) && (
                <div className={`${styles.accomBlock} mb-3`}>
                  <div className={styles.accomHeader}>
                    <span className={styles.accomTitle}>• Additional Services</span>
                  </div>
                  <div className={styles.accomDivider}></div>
                  <div className={localStyles.ancillaryList}>
                    {hasPaidBaggage && (
                      <div className={localStyles.ancillaryGroup}>
                        <p className={localStyles.ancillaryGroupTitle}>Extra Baggage</p>
                        <div className={localStyles.ancillaryGrid}>
                          {paidAncillaries.baggage.map((bag, idx) => (
                            <div key={idx} className={localStyles.ancillaryCard}>
                              <div className={localStyles.ancillaryCardTop}>
                                <span className={localStyles.ancillaryName}>
                                  {bag.passenger?.first_name} {bag.passenger?.last_name}
                                </span>
                                <span className={localStyles.ancillaryPrice}>
                                  {getInvoiceCurrency()}{' '}
                                  {convertToCustomerCurrency(
                                    bag.price,
                                    bag.currency || paidAncillaries.currency
                                  )}
                                </span>
                              </div>
                              <p className={localStyles.ancillaryDesc}>
                                {bag.description || `Checked baggage ${bag.baggage_weight || ''}`.trim()}
                              </p>
                              {bag.journeys?.length > 0 && (
                                <p className={localStyles.ancillaryMeta}>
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
                      <div className={localStyles.ancillaryGroup}>
                        <p className={localStyles.ancillaryGroupTitle}>Seat Selection</p>
                        <div className={localStyles.ancillaryGrid}>
                          {paidAncillaries.seat.map((seat, idx) => (
                            <div key={idx} className={localStyles.ancillaryCard}>
                              <div className={localStyles.ancillaryCardTop}>
                                <span className={localStyles.ancillaryName}>
                                  {seat.passenger?.first_name} {seat.passenger?.last_name} — Seat {seat.seat_name}
                                </span>
                                <span className={localStyles.ancillaryPrice}>
                                  {getInvoiceCurrency()}{' '}
                                  {convertToCustomerCurrency(
                                    seat.price,
                                    seat.currency || paidAncillaries.currency
                                  )}
                                </span>
                              </div>
                              {seat.segment && (
                                <p className={localStyles.ancillaryMeta}>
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

              {/* ── PAYMENT SUMMARY ── */}
              <div className="text-end">
                <table className={`${styles.totaltable} w-100`}>
                  <tbody>
                    <tr>
                      <td>
                        Base Fare: {getInvoiceCurrency()}{' '}
                        {convertToCustomerCurrency(
                          Number(voucherDetail?.pricing?.base_amount) +
                            Number(voucherDetail?.pricing?.total_markup_amount)
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        Taxes &amp; Fees: {getInvoiceCurrency()}{' '}
                        {convertToCustomerCurrency(voucherDetail?.pricing?.tax_amount)}
                      </td>
                    </tr>
                    {(hasPaidBaggage || hasPaidSeats) && paidAncillaries?.total_amount ? (
                      <tr>
                        <td>
                          Additional Services: {getInvoiceCurrency()}{' '}
                          {convertToCustomerCurrency(
                            paidAncillaries.total_amount,
                            paidAncillaries.currency
                          )}
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>

              <div className={styles.invTotalSection}>
                <div className={styles.invTotalLabel}>Total:</div>
                <div className={styles.invTotalAmount}>
                  {getInvoiceCurrency()} {getDisplayTotal()}
                </div>
                <span className='small'>Included VAT and Taxes</span>
              </div>

              <div className={styles.invTotalDivider}></div>

              <div className={styles.invTotalNote}>
                <b>Important Information</b>
                <ul style={{ paddingLeft: '18px', marginTop: '8px' }}>
                  <li style={{ fontSize: '0.88rem', color: '#555', marginBottom: '5px' }}>Please arrive at the airport at least 3 hours before international flights and 2 hours before domestic flights.</li>
                  <li style={{ fontSize: '0.88rem', color: '#555', marginBottom: '5px' }}>A valid passport and visa (if required) must be shown at check-in.</li>
                  <li style={{ fontSize: '0.88rem', color: '#555', marginBottom: '5px' }}>Check-in closes 60 minutes before international flights and 45 minutes before domestic flights.</li>
                  <li style={{ fontSize: '0.88rem', color: '#555', marginBottom: '5px' }}>Baggage allowance is subject to the airline’s terms and conditions. </li>
                  <li style={{ fontSize: '0.88rem', color: '#555', marginBottom: '5px' }}>This is an electronic ticket. No paper ticket is required for travel.</li>
                </ul>
              </div>
              <div className={styles.invTotalDivider}></div>
            </div>
            <div className="text-end mt-4 mb-4 me-3">
              <p className="mb-0">Thank you and Best Regards</p>
              <p className="fw-bold">Al-Hijaz Tours </p>
            </div>
            <p className="text-center mt-1">
              <b>Note:</b> This is a computer generated invoice and does not require any physical signature.
            </p>
            {/* ── FOOTER BAR ── */}
            <div className={styles.invFooterBar}>
              <div className={styles.invFooterLeft}>
                <span className={styles.invFooterItem}>
                  <FaPhone size={13} className={styles.invFooterIcon} />
                  01217772522
                </span>
                <span className={styles.invFooterItem}>
                  <FaEnvelope size={13} className={styles.invFooterIcon} />
                  info@alhijaztours.net
                </span>
              </div>
              <div className={styles.invFooterRight}>
                <span className={styles.invFooterCompany}>Al-Hijaz Tours</span>
                <span className={styles.invFooterItem}>
                  www.alhijaztours.net
                  <FaGlobe size={13} className={styles.invFooterIcon} />
                </span>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  )
}
