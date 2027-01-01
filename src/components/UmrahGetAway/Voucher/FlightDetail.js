import React from 'react'
import styles from '../Checkout/Checkout.module.css';
import { FaPlane } from 'react-icons/fa';
import moment from 'moment';
import { IoAirplaneSharp } from 'react-icons/io5';
import Image from 'next/image';
import airline from "@/util/airlines.json"
import ServiceBookingMeta from './ServiceBookingMeta';

function getPassengerTypeLabel(type) {
  const value = String(type || '').toLowerCase();
  if (value === 'adult' || value === 'adt') return 'Adult';
  if (value === 'child' || value === 'chd') return 'Child';
  if (value === 'infant' || value === 'inf' || value === 'infant_without_seat') return 'Infant';
  return type || 'Passenger';
}

function getSeatForPassenger(passenger, flightNum) {
  return passenger?.seats?.find(
    (seat) => String(seat.flightNum) === String(flightNum) && seat.seatNum
  )?.seatNum || '';
}

function getTicketForSegment(pnrList, flightNum, passengerIndex) {
  const pnr = (pnrList || []).find(
    (item) => String(item.flightNum) === String(flightNum) || String(item.flight_number) === String(flightNum)
  );
  const ticket = pnr?.ticketNums?.find(
    (item) => Number(item.passengerIndex) === Number(passengerIndex)
  );
  return ticket?.ticketNum || '';
}

export default function FlightDetail({ FlightData, type, bookingService }) {
  const confirmed = bookingService?.details?.data || {};
  const passengers = confirmed.passenger_details || [];
  const pnrList = confirmed.pnr_list || [];
  const baggageInfo = confirmed.baggage_info || FlightData?.baggage_info || {};

  const flight = {
    ...FlightData,
    segments: confirmed.segments?.length ? confirmed.segments : FlightData?.segments,
    trip_type: confirmed.flight_details?.trip_type || FlightData?.trip_type,
  };

  const groupSegments = (flightData) => {
    if (!flightData?.segments?.length) return [];
    if (flightData.trip_type === 'return') {
      const midpoint = Math.ceil(flightData.segments.length / 2);
      return [
        { segments: flightData.segments.slice(0, midpoint), label: 'Departure' },
        { segments: flightData.segments.slice(midpoint), label: 'Return' }
      ];
    }
    return [{ segments: flightData.segments, label: 'Departure' }];
  };

  const firstPassengerCheckIn = passengers?.[0]?.checkIn || {};
  const metaItems = [
    { label: 'Air PNR', value: confirmed.air_pnr || firstPassengerCheckIn.airPnr || null },
    { label: 'PNR', value: confirmed.booking_reference || firstPassengerCheckIn.pnr || bookingService?.reference || null },
    { label: 'Order ID', value: confirmed.order_id || bookingService?.order_id || null },
  ];

  const baggageChips = [];
  if (baggageInfo?.adult?.[0] || baggageInfo?.adult?.cabin || baggageInfo?.adult?.checked) {
    const adultBag = Array.isArray(baggageInfo.adult) ? baggageInfo.adult[0] : baggageInfo.adult;
    if (adultBag?.cabin || adultBag?.checked) {
      baggageChips.push(`Adult: ${[adultBag.cabin, adultBag.checked].filter(Boolean).join(' | ')}`);
    }
  }
  if (baggageInfo?.child?.[0] || baggageInfo?.child?.cabin || baggageInfo?.child?.checked) {
    const childBag = Array.isArray(baggageInfo.child) ? baggageInfo.child[0] : baggageInfo.child;
    if (childBag?.cabin || childBag?.checked) {
      baggageChips.push(`Child: ${[childBag.cabin, childBag.checked].filter(Boolean).join(' | ')}`);
    }
  }
  if (baggageInfo?.infant?.[0] || baggageInfo?.infant?.cabin || baggageInfo?.infant?.checked) {
    const infantBag = Array.isArray(baggageInfo.infant) ? baggageInfo.infant[0] : baggageInfo.infant;
    if (infantBag?.cabin || infantBag?.checked) {
      baggageChips.push(`Infant: ${[infantBag.cabin, infantBag.checked].filter(Boolean).join(' | ')}`);
    }
  }

  const hasPassengerExtras = passengers.some((passenger) => {
    const seats = (passenger.seats || []).some((seat) => seat.seatNum);
    const ticket = passenger.ticketNum || passenger.checkIn?.ticketNum;
    return seats || ticket;
  }) || pnrList.length > 0;

  return (
    <div style={{ borderBottom: '1px solid #e8e8e8', marginTop: '0' }}>
      <div style={{ background: '#1a7a3c', color: '#ffffff', padding: '0.65rem 1.5rem', fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, background: '#c49a2a', borderRadius: 4, flexShrink: 0 }}>
          <FaPlane size={12} />
        </span>
        FLIGHT DETAILS
        <span style={{ flex: 1, height: 1, background: 'linear-gradient(to right, rgba(255,255,255,0.45), rgba(255,255,255,0))' }} />
      </div>

      <div className={`bg-white pt-3 mb-3 px-3`}>
        <ServiceBookingMeta items={metaItems} />

        <div className="row gy-4 align-items-center justify-content-between">
          <div className="col">
            {groupSegments(flight).map((group, idx) => {
              const firstSegment = group.segments[0];
              const lastSegment = group.segments[group.segments.length - 1];
              const totalTime = group.segments.reduce((acc, seg, segIdx) => {
                let time = acc + (seg.duration || 0);
                const nextSeg = group.segments[segIdx + 1];
                if (nextSeg) {
                  time += moment(nextSeg.departure.datetime).diff(moment(seg.arrival.datetime), 'minutes');
                }
                return time;
              }, 0);
              const airlineData = airline.find((a) => a.iata === firstSegment.airline.code);
              const dayDiff = moment(lastSegment?.arrival?.datetime)
                .startOf('day')
                .diff(
                  moment(firstSegment?.departure?.datetime).startOf('day'),
                  'days'
                );
              const stopCount = Math.max(group.segments.length - 1, 0);
              const stopCodes = group.segments
                .slice(0, -1)
                .map((seg) => seg?.arrival?.airport_code)
                .filter(Boolean);
              const stopLabel =
                group.segments.length === 1 && group.segments[0].stops === 0
                  ? 'Direct'
                  : stopCount > 0
                    ? `${stopCount} ${stopCount === 1 ? 'stop' : 'stops'}${
                        stopCodes.length ? ` · ${stopCodes.join(', ')}` : ''
                      }`
                    : 'Direct';

              return (
                <div key={idx} className={`row mb-3 ${styles.flightDetailBox} p-3`}>
                  <div className='col-xl-12 col-lg-12 col-md-12'>
                    <div className='d-flex align-items-center mb-2'>
                      <span className={`rounded py-1 px-2 small ${idx === 0 ? 'bg-success-subtle text-success' : 'bg-primary-subtle text-primary'} me-2`}>{group.label}</span>
                      <span className='text-muted small'>{moment(firstSegment.departure.datetime).format('ll')} {type === 'receipt' && `(Flight No: ${firstSegment.flight_number})`}</span>
                    </div>
                  </div>
                  <div className='col-xl-12 col-lg-12 col-md-12'>
                    <div className='row gx-lg-5 gx-3 gy-4 align-items-center'>
                      <div className='col-sm-auto'>
                        <div className='d-flex align-items-center justify-content-start'>
                          <div className='d-start fl-pic'>
                            {firstSegment.airline?.logo_url ? (
                              <Image src={firstSegment.airline.logo_url} height={30} width={30} quality={50} className="me-1" alt={firstSegment.airline.code + '-' + idx} />
                            ) : airlineData?.logo ? (
                              <Image src={airlineData.logo} height={30} width={30} quality={50} className="me-1" alt={airlineData.icao + '-' + idx} />
                            ) : null}
                          </div>
                          <div className="d-end fl-title ps-2">
                            <div className="text-dark fw-medium">{firstSegment.airline.name || airlineData?.name || firstSegment.airline.code}</div>
                            <div className="small text-muted">{firstSegment.cabin_class?.name || ''}</div>
                          </div>
                        </div>
                      </div>
                      <div className="col">
                        <div className="row gx-3 align-items-center">
                          <div className="col-auto">
                            <div className="text-dark fw-bold">{moment(firstSegment.departure.datetime).format('HH:mm')}</div>
                            <div className="text-muted small">{firstSegment.departure.airport_code}</div>
                          </div>
                          <div className="col text-center position-relative">
                            <div className="flightLine departure">
                              <div></div>
                              <div></div>
                            </div>
                            <div className='flight-p-icon'><IoAirplaneSharp color='#8c9096' /></div>
                            <div className="text-muted text-sm fw-medium mt-3">{stopLabel}</div>
                          </div>
                          <div className="col-auto">
                            <div className={`text-dark fw-bold ${styles.arrivalTime}`}>
                              {moment(lastSegment.arrival.datetime).format('HH:mm')}
                              {dayDiff > 0 && (
                                <sup className={styles.dayOffset}>+{dayDiff}</sup>
                              )}
                            </div>
                            <div className="text-muted small">{lastSegment.arrival.airport_code}</div>
                          </div>
                        </div>
                      </div>
                      <div className="col-md-auto">
                        <div className="text-muted text-sm fw-medium">Duration</div>
                        <div className="text-dark fw-medium">{Math.floor(totalTime / 60)}h {totalTime % 60}m</div>
                      </div>
                    </div>
                  </div>

                  {passengers.length > 0 && group.segments.some((segment) =>
                    passengers.some((passenger, pIdx) => {
                      const seatNo = getSeatForPassenger(passenger, segment.flight_number);
                      const ticketNo =
                        passenger.ticketNum ||
                        passenger.checkIn?.ticketNum ||
                        getTicketForSegment(pnrList, segment.flight_number, passenger.passengerIndex || pIdx + 1);
                      return Boolean(seatNo || ticketNo);
                    })
                  ) && (
                    <div className="col-12 mt-3">
                      <div className={styles.flightChipRow}>
                        {group.segments.flatMap((segment) =>
                          passengers.map((passenger, pIdx) => {
                            const seatNo = getSeatForPassenger(passenger, segment.flight_number);
                            const ticketNo =
                              passenger.ticketNum ||
                              passenger.checkIn?.ticketNum ||
                              getTicketForSegment(pnrList, segment.flight_number, passenger.passengerIndex || pIdx + 1);
                            if (!seatNo && !ticketNo) return null;
                            return (
                              <span key={`${segment.flight_number}-${pIdx}`} className={styles.flightChip}>
                                {passenger.firstName} {passenger.lastName}
                                {ticketNo ? ` · E-Ticket ${ticketNo}` : ''}
                                {seatNo ? ` · Seat ${seatNo} (${segment.airline?.code || ''}${segment.flight_number})` : ''}
                              </span>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Hidden for now: show only once ticket/seat numbers are issued */}
        {hasPassengerExtras && passengers.length > 0 && (
          <div className={styles.flightExtraBlock}>
            <p className={styles.flightExtraTitle}>Flight Passengers</p>
            <div className="table-responsive">
              <table className={styles.flightPassengerTable}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Passenger</th>
                    <th>Ticket</th>
                    <th>Seats</th>
                  </tr>
                </thead>
                <tbody>
                  {passengers.map((passenger, index) => {
                    const seatLabels = (passenger.seats || [])
                      .filter((seat) => seat.seatNum)
                      .map((seat) => `${seat.airline || ''}${seat.flightNum}: ${seat.seatNum}`)
                      .join(', ');
                    const ticketNo = passenger.ticketNum || passenger.checkIn?.ticketNum || '';
                    return (
                      <tr key={`${passenger.firstName}-${passenger.lastName}-${index}`}>
                        <td>{index + 1}</td>
                        <td>
                          <div className={styles.flightPassengerName}>
                            {(passenger.title || '').toUpperCase()} {passenger.firstName} {passenger.lastName}
                          </div>
                          <span className={styles.flightPassengerType}>
                            {getPassengerTypeLabel(passenger.type || passenger.psgType)}
                          </span>
                        </td>
                        <td>{ticketNo || '—'}</td>
                        <td>{seatLabels || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {baggageChips.length > 0 && (
          <div className={styles.flightExtraBlock}>
            <p className={styles.flightExtraTitle}>Included Baggage</p>
            <div className={styles.flightBaggageRow}>
              {baggageChips.map((chip) => (
                <span key={chip} className={styles.flightChip}>{chip}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
