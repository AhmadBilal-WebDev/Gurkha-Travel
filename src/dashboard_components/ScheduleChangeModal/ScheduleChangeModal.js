'use client';
import React, { useEffect, useState } from 'react';
import { Modal, Loader } from '@mantine/core';
import { FaArrowRight, FaClock, FaPlane } from 'react-icons/fa';
import moment from 'moment';
import styles from './ScheduleChangeModal.module.css';

async function fetchScheduleChanges({ provider, bookingReference }) {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/flights/booking/schedule/change/pending`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        provider,
        booking_reference: bookingReference,
      }),
    },
  );
  const data = await res.json();
  return { ok: res.ok, data };
}

async function acceptScheduleChange({ provider, bookingReference }) {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/flights/booking/schedule/change/accept`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        provider,
        booking_reference: bookingReference,
      }),
    },
  );
  const data = await res.json();
  return { ok: res.ok, data };
}

function itemNeedsAcceptance(item) {
  const level = String(item?.sensitivity_level ?? '');
  if (level !== '1' && level !== '2') return false;
  if (item?.already_applied) return false;
  return true;
}

function formatFlightDuration(minutes) {
  if (minutes == null || minutes === '') return null;
  const total = Number(minutes);
  if (Number.isNaN(total)) return null;
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

function formatSegmentDate(date, time) {
  if (!date) return '—';
  const raw = time ? `${date} ${time}` : date;
  const parsed = moment(raw, ['YYYY-MM-DD HH:mm', 'YYYY-MM-DD'], true);
  if (!parsed.isValid()) return date;
  return time ? parsed.format('DD MMM YYYY, HH:mm') : parsed.format('DD MMM YYYY');
}

function formatActionLabel(action) {
  if (!action) return '';
  return String(action)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function hasTerminal(value) {
  if (value == null || value === '') return false;
  return String(value) !== '0';
}

function formatCabin(segment) {
  const cabin = segment?.cabinClass || '';
  const bookingCode = segment?.bookingCode || '';
  if (cabin && bookingCode) return `${cabin}/${bookingCode}`;
  return cabin || bookingCode || '';
}

function formatSex(sex) {
  const value = String(sex || '').toUpperCase();
  if (value === 'M' || value === 'MALE') return 'Male';
  if (value === 'F' || value === 'FEMALE') return 'Female';
  return sex || '';
}

function flattenJourneys(journeys = []) {
  return journeys.flatMap((journey, journeyIdx) =>
    (journey?.segments || []).map((segment, segmentIdx) => ({
      ...segment,
      journeySeq: journey?.journeySeq || String(journeyIdx + 1),
      segmentIdx,
    })),
  );
}

function isCancelAction(item) {
  return String(item?.action || '').toLowerCase().includes('cancel');
}

function isProtectedAction(item) {
  return String(item?.action || '').toLowerCase().includes('protect');
}

function fieldChanged(origin, updated, key) {
  const a = origin?.[key] ?? null;
  const b = updated?.[key] ?? null;
  if (a == null && b == null) return false;
  return String(a) !== String(b);
}

function SegmentCard({ segment, compareWith, variant, protectedFlight }) {
  const changed = (key) =>
    compareWith ? fieldChanged(compareWith, segment, key) : false;

  const flightLabel = `${segment?.airline || ''}${segment?.flightNum || ''}`.trim() || '—';
  const duration = formatFlightDuration(segment?.flightTime);
  const cabinLabel = formatCabin(segment);

  return (
    <div className={`${styles.segmentCard} ${styles[`segment${variant}`]}`}>
      <div className={styles.segmentTop}>
        <span className={styles.flightCode}>{flightLabel}</span>
        <div className={styles.segmentMeta}>
          {protectedFlight && <span className={styles.protectBadge}>Protected</span>}
          {cabinLabel && <span className={styles.cabinBadge}>{cabinLabel}</span>}
          {segment?.equipment && (
            <span className={styles.cabinBadge}>{segment.equipment}</span>
          )}
        </div>
      </div>

      <div className={styles.routeRow}>
        <div className={styles.routePoint}>
          <span className={`${styles.airport} ${changed('departure') ? styles.changed : ''}`}>
            {segment?.departure || '—'}
          </span>
          <span className={`${styles.datetime} ${changed('departureDate') || changed('departureTime') ? styles.changed : ''}`}>
            {formatSegmentDate(segment?.departureDate, segment?.departureTime)}
          </span>
          {hasTerminal(segment?.departureTerminal) && (
            <span className={`${styles.terminal} ${changed('departureTerminal') ? styles.changed : ''}`}>
              Terminal {segment.departureTerminal}
            </span>
          )}
        </div>

        <div className={styles.routeMid}>
          <FaArrowRight size={12} />
          {duration && <span className={styles.duration}>{duration}</span>}
        </div>

        <div className={`${styles.routePoint} ${styles.routePointEnd}`}>
          <span className={`${styles.airport} ${changed('arrival') ? styles.changed : ''}`}>
            {segment?.arrival || '—'}
          </span>
          <span className={`${styles.datetime} ${changed('arrivalDate') || changed('arrivalTime') ? styles.changed : ''}`}>
            {formatSegmentDate(segment?.arrivalDate, segment?.arrivalTime)}
          </span>
          {hasTerminal(segment?.arrivalTerminal) && (
            <span className={`${styles.terminal} ${changed('arrivalTerminal') ? styles.changed : ''}`}>
              Terminal {segment.arrivalTerminal}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function CanceledSegmentCard({ origin }) {
  const flightLabel = `${origin?.airline || ''}${origin?.flightNum || ''}`.trim() || '—';
  const cabinLabel = formatCabin(origin);

  return (
    <div className={`${styles.segmentCard} ${styles.segmentCanceled}`}>
      <div className={styles.segmentTop}>
        <span className={styles.flightCode}>{flightLabel}</span>
        <div className={styles.segmentMeta}>
          {cabinLabel && <span className={styles.cabinBadge}>{cabinLabel}</span>}
          {origin?.equipment && (
            <span className={styles.cabinBadge}>{origin.equipment}</span>
          )}
        </div>
      </div>

      <div className={styles.canceledBody}>
        <p className={styles.canceledRoute}>
          {origin?.departure || '—'} → {origin?.arrival || '—'}
        </p>
        <p className={styles.canceledStatus}>Canceled</p>
        <p className={styles.canceledHint}>Canceled — no replacement flight in the updated itinerary.</p>
      </div>
    </div>
  );
}

function JourneyCompare({
  journeySeq,
  originSegments,
  changeSegments,
  cancelAction,
  protectedAction,
}) {
  const journeyCanceled = cancelAction && originSegments.length > 0 && changeSegments.length === 0;
  const maxLen = Math.max(
    originSegments.length,
    changeSegments.length,
    journeyCanceled ? originSegments.length : 0,
  );

  return (
    <div className={styles.journeyBlock}>
      <h5 className={styles.journeyTitle}>
        Journey {journeySeq}
        {journeyCanceled ? ' · Canceled' : ''}
        {protectedAction && changeSegments.length > 0 ? ' · Protected flight' : ''}
      </h5>
      {Array.from({ length: maxLen }).map((_, idx) => {
        const origin = originSegments[idx];
        const changed = changeSegments[idx];
        const segmentCanceled = Boolean(origin && !changed && (cancelAction || journeyCanceled));
        return (
          <div key={`${journeySeq}-${idx}`} className={styles.compareRow}>
            <div className={styles.compareCol}>
              <p className={styles.compareLabel}>Original</p>
              {origin ? (
                <SegmentCard segment={origin} compareWith={changed} variant="Original" />
              ) : (
                <div className={styles.emptySegment}>No original segment</div>
              )}
            </div>
            <div className={styles.compareCol}>
              <p className={styles.compareLabel}>
                {protectedAction && changed ? 'Updated · Protected' : 'Updated'}
              </p>
              {changed ? (
                <SegmentCard
                  segment={changed}
                  compareWith={origin}
                  variant="Updated"
                  protectedFlight={protectedAction}
                />
              ) : segmentCanceled ? (
                <CanceledSegmentCard origin={origin} />
              ) : (
                <div className={styles.emptySegment}>No updated segment</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ChangeItem({ item }) {
  const originFlat = flattenJourneys(item?.origin_flight_list);
  const changeFlat = flattenJourneys(item?.change_flight_list);
  const cancelAction = isCancelAction(item);
  const protectedAction = isProtectedAction(item);
  const journeySeqs = [
    ...new Set([
      ...originFlat.map((s) => String(s.journeySeq)),
      ...changeFlat.map((s) => String(s.journeySeq)),
    ]),
  ];
  const autoApplied = item?.already_applied && !item?.needs_accept;
  const actionClass = cancelAction ? styles.cancelBadge : styles.actionBadge;

  return (
    <div className={styles.changeItem}>
      <div className={styles.changeHeader}>
        <div>
          <p className={styles.userMessage}>
            {item?.user_message || formatActionLabel(item?.action) || 'Schedule update'}
          </p>
          {item?.message_create_time && (
            <p className={styles.messageTime}>
              Notified {moment(item.message_create_time).format('DD MMM YYYY, HH:mm')}
            </p>
          )}
        </div>
        <div className={styles.badgeRow}>
          {item?.action && (
            <span className={actionClass}>{formatActionLabel(item.action)}</span>
          )}
          {item?.already_applied && (
            <span className={styles.appliedBadge}>Already applied</span>
          )}
          {item?.needs_accept && (
            <span className={styles.acceptBadge}>Needs accept</span>
          )}
        </div>
      </div>

      <div className={styles.itemMetaGrid}>
        {item?.order_num && (
          <div className={styles.itemMeta}>
            <span className={styles.metaLabel}>Order No.</span>
            <span className={styles.itemMetaValue}>{item.order_num}</span>
          </div>
        )}
        {item?.order_pnr && (
          <div className={styles.itemMeta}>
            <span className={styles.metaLabel}>PNR</span>
            <span className={styles.itemMetaValue}>{item.order_pnr}</span>
          </div>
        )}
        {item?.order_airline_pnr && (
          <div className={styles.itemMeta}>
            <span className={styles.metaLabel}>Airline PNR</span>
            <span className={styles.itemMetaValue}>{item.order_airline_pnr}</span>
          </div>
        )}
      </div>

      {autoApplied && (
        <div className={styles.noticeBox}>
          According to the airline policy, there is no need to confirm this schedule change.
          The ticket has been auto-revalidated and the passenger can travel as per the updated itinerary.
        </div>
      )}

      {item?.needs_accept && (
        <div className={styles.acceptNotice}>
          Please confirm this schedule change with the passenger(s). Accept the change so the ticket
          can be revalidated against the updated itinerary.
        </div>
      )}

      {journeySeqs.length > 0 ? (
        journeySeqs.map((seq) => (
          <JourneyCompare
            key={seq}
            journeySeq={seq}
            originSegments={originFlat.filter((s) => String(s.journeySeq) === seq)}
            changeSegments={changeFlat.filter((s) => String(s.journeySeq) === seq)}
            cancelAction={cancelAction}
            protectedAction={protectedAction}
          />
        ))
      ) : (
        <p className={styles.hint}>No flight details available for this update.</p>
      )}

      {Array.isArray(item?.passengers) && item.passengers.length > 0 && (
        <div className={styles.passengerBlock}>
          <p className={styles.compareLabel}>Passengers</p>
          <ul className={styles.passengerList}>
            {item.passengers.map((pax, idx) => (
              <li key={idx}>
                <span className={styles.paxName}>
                  {[pax.firstName, pax.lastName].filter(Boolean).join(' ') || 'Passenger'}
                </span>
                {formatSex(pax.sex) && <span className={styles.paxMeta}>{formatSex(pax.sex)}</span>}
                {pax.psgType && <span className={styles.paxMeta}>{pax.psgType}</span>}
                {pax.ticketNum && (
                  <span className={styles.paxMeta}>Ticket: {pax.ticketNum}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function ScheduleChangeModal({
  opened,
  onClose,
  bookingReference,
  provider,
  onSuccess,
}) {
  const [loading, setLoading] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState('');
  const [acceptError, setAcceptError] = useState('');
  const [acceptSuccess, setAcceptSuccess] = useState('');
  const [payload, setPayload] = useState(null);

  async function loadChanges({ keepSuccess = false } = {}) {
    setLoading(true);
    setError('');
    if (!keepSuccess) {
      setAcceptError('');
      setAcceptSuccess('');
    }
    setPayload(null);

    try {
      const { ok, data } = await fetchScheduleChanges({
        provider,
        bookingReference,
      });

      console.log('Schedule change pending response:', data);

      if (!ok || data?.success === false) {
        setError(
          data?.message ||
            data?.error?.message ||
            'Failed to fetch schedule changes.',
        );
        return;
      }

      setPayload(data);
    } catch (err) {
      console.log('Schedule change pending error:', err);
      setError('A network error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!opened || !bookingReference || !provider) return;

    let cancelled = false;

    async function run() {
      setLoading(true);
      setError('');
      setAcceptError('');
      setAcceptSuccess('');
      setPayload(null);

      try {
        const { ok, data } = await fetchScheduleChanges({
          provider,
          bookingReference,
        });
        if (cancelled) return;

        console.log('Schedule change pending response:', data);

        if (!ok || data?.success === false) {
          setError(
            data?.message ||
              data?.error?.message ||
              'Failed to fetch schedule changes.',
          );
          return;
        }

        setPayload(data);
      } catch (err) {
        if (cancelled) return;
        console.log('Schedule change pending error:', err);
        setError('A network error occurred. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [opened, bookingReference, provider]);

  const handleClose = () => {
    if (loading || accepting) return;
    onClose?.();
  };

  const handleAccept = async () => {
    if (!bookingReference || !provider || accepting) return;

    setAccepting(true);
    setAcceptError('');
    setAcceptSuccess('');

    try {
      const { ok, data } = await acceptScheduleChange({
        provider: payload?.provider || provider,
        bookingReference,
      });

      console.log('Schedule change accept response:', data);

      if (!ok || data?.success === false) {
        setAcceptError(
          data?.message ||
            data?.error?.message ||
            'Failed to accept schedule change.',
        );
        return;
      }

      setAcceptSuccess(data?.message || 'Schedule change accepted successfully.');
      onSuccess?.();
      await loadChanges({ keepSuccess: true });
    } catch (err) {
      console.log('Schedule change accept error:', err);
      setAcceptError('A network error occurred. Please try again.');
    } finally {
      setAccepting(false);
    }
  };

  const items = payload?.data?.items || [];
  const bookingData = payload?.data;
  const showAcceptButton = items.some(itemNeedsAcceptance);
  const busy = loading || accepting;

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={
        <div className="d-flex align-items-center gap-2">
          <FaClock size={16} color="#1a7a3c" />
          <span>Schedule Updates</span>
        </div>
      }
      centered
      size="xl"
      overlayProps={{ backgroundOpacity: 0.45, blur: 3 }}
      closeOnClickOutside={!busy}
      closeOnEscape={!busy}
    >
      {loading ? (
        <div className={styles.loaderWrap}>
          <Loader color="#1a7a3c" size="md" />
          <p className={styles.loaderText}>Checking for schedule updates…</p>
        </div>
      ) : (
        <>
          {error && <div className={styles.errorBanner}>{error}</div>}

          {!error && payload && (
            <div className={styles.content}>
              <div className={styles.metaBar}>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Booking</span>
                  <span className={styles.metaValue}>
                    {bookingData?.booking_reference || bookingReference}
                  </span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Status</span>
                  <span className={styles.metaValue}>
                    {bookingData?.booking_status
                      ? formatActionLabel(bookingData.booking_status)
                      : '—'}
                  </span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Pending accept</span>
                  <span className={styles.metaValue}>
                    {bookingData?.pending_accept_count ?? 0}
                  </span>
                </div>
              </div>

              {payload?.message && (
                <p className={styles.apiMessage}>{payload.message}</p>
              )}

              {acceptSuccess && (
                <div className={styles.successBanner}>{acceptSuccess}</div>
              )}
              {acceptError && (
                <div className={styles.errorBanner}>{acceptError}</div>
              )}

              {items.length === 0 ? (
                <div className={styles.emptyState}>
                  <FaPlane size={22} />
                  <p>No schedule changes found for this booking.</p>
                </div>
              ) : (
                items.map((item) => (
                  <ChangeItem key={item.notify_id || item.message_id} item={item} />
                ))
              )}
            </div>
          )}
        </>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.btnSecondary}
          onClick={handleClose}
          disabled={busy}
        >
          Close
        </button>
        {showAcceptButton && !acceptSuccess && (
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={handleAccept}
            disabled={busy}
          >
            {accepting ? 'Accepting…' : 'Accept schedule change'}
          </button>
        )}
      </div>
    </Modal>
  );
}
