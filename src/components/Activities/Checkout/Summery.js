'use client'
import React from 'react'
import Image from 'next/image';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import { LuBadgeCheck, LuCalendarDays, LuCircleCheck, LuHeadphones, LuShieldCheck, LuTag, LuTicket, LuUsers } from 'react-icons/lu';
import { MdInfoOutline, MdLocationOn, MdOutlineTranslate } from 'react-icons/md';
import { IoInformation, IoCheckmarkCircle, IoCloseCircle, IoTimeOutline, IoTimerOutline } from 'react-icons/io5';
import { Modal } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import moment from 'moment';
import { getActivityCancellationDisplay } from '@/util/activityCancellation';
import styles from './Summery.module.css';

const PAX_LABELS = {
  ADULT: 'Adult',
  CHILD: 'Child',
  SENIOR: 'Senior',
  INFANT: 'Infant',
}

function formatAgeRange(ageFrom, ageTo) {
  if (ageFrom == null && ageTo == null) return ''
  const to = ageTo != null && ageTo >= 999 ? '99+' : ageTo
  if (ageFrom != null && to != null) return `(age ${ageFrom}–${to})`
  if (ageFrom != null) return `(age ${ageFrom}+)`
  return ''
}

function getPolicyDeadline(policy) {
  return policy?.from || policy?.dateFrom || null
}

/** Parse from/dateFrom as UTC so "2026-10-21T23:59:00Z" stays Oct 21. */
function parsePolicyDateUtc(raw) {
  if (!raw) return null
  const d = moment.utc(raw)
  return d.isValid() ? d : null
}

function formatDeadlineDate(policy) {
  const d = parsePolicyDateUtc(getPolicyDeadline(policy))
  return d ? d.format('D MMM YYYY') : null
}

/** True when a charged fee window has already started (show non refundable). */
function isChargeWindowActive(policies = []) {
  const now = moment.utc()
  const charged = policies
    .map((p) => {
      const amount = Number(p?.amount ?? p?.original_amount ?? 0)
      if (!(amount > 0)) return null
      const d = parsePolicyDateUtc(getPolicyDeadline(p))
      return d ? { date: d, amount } : null
    })
    .filter(Boolean)
  if (!charged.length) return false
  const earliest = charged.reduce((a, b) => (a.date.isBefore(b.date) ? a : b))
  return !now.isBefore(earliest.date)
}

function getPolicyHours(policy, travelDate, sessionCode) {
  const raw =
    policy?.time_duration ??
    policy?.timeDuration ??
    policy?.hoursBefore ??
    policy?.hours
  const hours = Number(raw)
  if (Number.isFinite(hours) && hours >= 0) return hours

  const deadlineRaw = getPolicyDeadline(policy)
  if (!deadlineRaw || !travelDate) return null

  const deadline = parsePolicyDateUtc(deadlineRaw) || moment(deadlineRaw)
  if (!deadline.isValid()) return null

  let activityStart = moment(travelDate)
  if (!activityStart.isValid()) return null

  if (sessionCode) {
    const session = moment(sessionCode, ['HH:mm', 'H:mm', 'hh:mm A'], true)
    if (session.isValid()) {
      activityStart = activityStart
        .hour(session.hour())
        .minute(session.minute())
        .second(0)
    }
  }

  return Math.max(0, activityStart.diff(deadline, 'hours'))
}

function formatPolicyTimeText(policy, travelDate, sessionCode) {
  // Prefer clear date when API sends `from`
  const deadlineLabel = formatDeadlineDate(policy)
  if (deadlineLabel && (policy?.from || policy?.dateFrom) && policy?.time_duration == null) {
    return `From ${deadlineLabel}`
  }

  const hours = getPolicyHours(policy, travelDate, sessionCode)
  if (hours != null) {
    if (hours >= 24) {
      const days = hours / 24
      const wholeDays = Number.isInteger(days) ? days : Math.round(days * 10) / 10
      return `${wholeDays} day${wholeDays > 1 ? 's' : ''} before activity`
    }
    return `${hours} hour${hours !== 1 ? 's' : ''} before activity`
  }

  if (deadlineLabel) return `From ${deadlineLabel}`
  return 'Before activity'
}

/** Prefer booking total so fee matches selected adults/children, not API 1-pax amount. */
function resolveCancellationFeeAmount(policyAmount, bookingTotal) {
  const total = Number(bookingTotal || 0)
  if (total > 0) return total
  return Number(policyAmount || 0)
}

function getPolicyCharge(policy, bookingTotal = 0) {
  if (policy?.type === 'percentage') {
    const value = Number(policy.value)
    const refundPercentage = 100 - value
    return {
      kind: 'percentage',
      value,
      refundText: `${value}% Charge`,
      refundDescription: `${value}% cancellation charge applies. You will receive ${refundPercentage}% of the total booking amount back.`,
      refundAmount: value === 100 && Number(bookingTotal) > 0 ? Number(bookingTotal) : null,
      isFree: value === 0,
      isFullCharge: value === 100,
    }
  }

  if (policy?.type === 'fixed') {
    const amount = resolveCancellationFeeAmount(policy.value, bookingTotal)
    return {
      kind: 'fixed',
      value: amount,
      refundText: 'Cancellation Fee',
      refundDescription: 'A fixed cancellation fee will be charged.',
      refundAmount: amount,
      isFree: Number(amount) === 0,
      isFullCharge: false,
    }
  }

  // API style: { from, amount, original_amount }
  if (policy?.amount != null || getPolicyDeadline(policy)) {
    const rawAmount = Number(policy.amount ?? policy.original_amount ?? 0)
    const deadlineLabel = formatDeadlineDate(policy)
    if (!Number.isFinite(rawAmount) || rawAmount === 0) {
      return {
        kind: 'percentage',
        value: 0,
        refundText: 'Free',
        refundDescription: deadlineLabel
          ? `Cancel free until ${deadlineLabel} and get a full refund.`
          : 'Cancel free until this date and get a full refund.',
        refundAmount: null,
        isFree: true,
        isFullCharge: false,
      }
    }
    const amount = resolveCancellationFeeAmount(rawAmount, bookingTotal)
    return {
      kind: 'fixed',
      value: amount,
      refundText: 'Fee applies',
      refundDescription: deadlineLabel
        ? `If you cancel on or after ${deadlineLabel}, this fee will be charged.`
        : 'If you cancel on or after this date, this fee will be charged.',
      refundAmount: amount,
      isFree: false,
      isFullCharge: false,
    }
  }

  return {
    kind: null,
    value: null,
    refundText: '',
    refundDescription: '',
    refundAmount: null,
    isFree: false,
    isFullCharge: false,
  }
}

function resolveCancellationPolicies(activityDetail) {
  const activityPolicy = activityDetail?.cancellation_policy
  const activityList = Array.isArray(activityPolicy?.cancellation_policies)
    ? activityPolicy.cancellation_policies
    : []
  const modalityList = Array.isArray(activityDetail?.modality?.cancellation_policies)
    ? activityDetail.modality.cancellation_policies
    : []

  const hasUsableActivityPolicy = activityList.some(
    (p) =>
      p?.time_duration != null ||
      p?.timeDuration != null ||
      p?.hoursBefore != null ||
      p?.hours != null ||
      p?.from != null ||
      p?.dateFrom != null ||
      p?.type != null ||
      p?.amount != null
  )

  return {
    cancel_policy: activityPolicy?.cancel_policy || (modalityList.length ? 'refundable' : null),
    cancellation_policies: hasUsableActivityPolicy ? activityList : modalityList,
  }
}

function getPolicySummaryContent(cancellationPolicy, policies = []) {
  const policyForDisplay = cancellationPolicy
    ? {
        ...cancellationPolicy,
        cancellation_policies:
          cancellationPolicy.cancellation_policies?.length
            ? cancellationPolicy.cancellation_policies
            : policies,
      }
    : { cancel_policy: 'refundable', cancellation_policies: policies }

  const display = getActivityCancellationDisplay(policyForDisplay)

  if (display.kind === 'non-refundable') {
    return 'This booking is non refundable.'
  }
  if (display.kind === 'free') {
    if (display.deadlineLabel && Number(display.earliestChargeAmount) > 0) {
      return `Free cancel before ${display.deadlineLabel}. After that, non refundable.`
    }
    if (display.deadlineLabel) {
      return `Free cancellation until ${display.deadlineLabel}.`
    }
    return 'Free cancellation is available for this booking.'
  }
  if (!cancellationPolicy && !policies.length) {
    return 'Cancellation terms apply to this booking.'
  }
  return 'Please check the full cancellation details before booking.'
}

export default function Summery({ activityDetail }) {
  const [opened, { open, close }] = useDisclosure(false)
  const modality = activityDetail?.modality
  const selectedPax = Array.isArray(modality?.selected_pax) ? modality.selected_pax : []
  const selectedServices = Array.isArray(activityDetail?.selected_services)
    ? activityDetail.selected_services
    : []
  const servicesTotal = selectedServices.reduce((acc, service) => {
    if (service.type === 'per_person') {
      return acc + Number(service.quantity || 0) * Number(service.price || 0)
    }
    return acc + Number(service.total ?? service.price ?? 0)
  }, 0)
  const travelersTotal = selectedPax.length > 0
    ? selectedPax.reduce(
        (sum, pax) => sum + Number(pax.quantity || 0) * Number(pax.amount || 0),
        0
      )
    : Number(activityDetail?.adults || 0) * Number(activityDetail?.price_per_adult || 0) +
      Number(activityDetail?.children || 0) * Number(activityDetail?.price_per_child || 0)
  // Prefer booked grand_total when present; otherwise travelers + services
  const subTotal = Number(activityDetail?.grand_total) > 0
    ? Number(activityDetail.grand_total)
    : travelersTotal + servicesTotal
  const resolvedPolicy = resolveCancellationPolicies(activityDetail)
  const hasCancellationInfo =
    !!activityDetail?.cancellation_policy ||
    (Array.isArray(modality?.cancellation_policies) && modality.cancellation_policies.length > 0)

  const formatSessionLabel = (codeOrName) => {
    if (!codeOrName) return ''
    const parsed = moment(codeOrName, ['HH:mm', 'H:mm', 'hh:mm A'], true)
    return parsed.isValid() ? parsed.format('hh:mm A') : codeOrName
  }

  const guestSummary = () => {
    if (selectedPax.length > 0) {
      return selectedPax
        .filter((p) => Number(p.quantity) > 0)
        .map((p) => {
          const qty = Number(p.quantity)
          const label = (PAX_LABELS[p.paxType] || p.paxType).toLowerCase()
          const plural = qty > 1 ? (p.paxType === 'CHILD' ? 'ren' : 's') : ''
          return `${qty} ${label}${plural}`
        })
        .join(', ')
    }
    const adults = Number(activityDetail?.adults || 0)
    const children = Number(activityDetail?.children || 0)
    const parts = []
    if (adults > 0) parts.push(`${adults} adult${adults > 1 ? 's' : ''}`)
    if (children > 0) parts.push(`${children} child${children > 1 ? 'ren' : ''}`)
    return parts.join(', ')
  }

  const travelDateLabel = (() => {
    if (!activityDetail?.travel_date) return ''
    const dateText = moment(activityDetail.travel_date).isValid()
      ? moment(activityDetail.travel_date).format('ddd DD MMM YYYY')
      : ''
    const session = modality?.session?.code || modality?.session
    const timeText = formatSessionLabel(session)
    if (dateText && timeText) return `${dateText} - starts ${timeText}`
    return dateText || timeText
  })()

  const activityImage = activityDetail?.featured_image || activityDetail?.banner_image || ''
  const optionName = modality?.name || ''
  const languageLabel = modality?.language?.description || modality?.language?.code || ''
  const locationLabel = [activityDetail?.city, activityDetail?.country].filter(Boolean).join(', ')
  const guestsText = guestSummary()

  const renderCancellationPolicy = () => {
    const { cancel_policy, cancellation_policies } = resolvedPolicy;

    if (!cancel_policy && (!cancellation_policies || cancellation_policies.length === 0)) {
      return (
        <div className="text-center text-muted py-3">
          No cancellation policy available.
        </div>
      );
    }

    if (cancel_policy === 'non-refundable') {
      return (
        <div className="policy-alert danger">
          <IoCloseCircle size={22} className="mt-1 flex-shrink-0" />
          <div>
            <h6>Non-Refundable</h6>
            <p>This booking cannot be cancelled or refunded under any circumstances.</p>
          </div>
        </div>
      );
    }

    if (cancellation_policies && cancellation_policies.length > 0) {
      const travelDate = activityDetail?.travel_date
      const sessionCode = modality?.session?.code || modality?.session
      // Shared activity rule: from + amount only (amount 0 = free)
      const sharedDisplay = getActivityCancellationDisplay({
        cancel_policy: cancel_policy || 'refundable',
        cancellation_policies,
      })
      const hasFromAmountPolicies = cancellation_policies.some(
        (p) => (p?.from || p?.dateFrom) && (p?.amount != null || p?.original_amount != null)
      )

      if (hasFromAmountPolicies || sharedDisplay.kind !== 'unknown') {
        if (sharedDisplay.kind !== 'free') {
          return (
            <div className="policy-alert danger">
              <IoCloseCircle size={22} className="mt-1 flex-shrink-0" />
              <div>
                <h6>Non-Refundable</h6>
                <p>This booking is non refundable.</p>
              </div>
            </div>
          )
        }

        const dateLabel = sharedDisplay.deadlineLabel

        return (
          <div>
            <div className="policy-alert success">
              <IoCheckmarkCircle size={22} className="mt-1 flex-shrink-0" />
              <div>
                <h6>You can cancel this booking</h6>
                <p>
                  {dateLabel
                    ? `Cancel free before ${dateLabel} and get a full refund.`
                    : 'Free cancellation is available until the deadline below.'}
                </p>
              </div>
            </div>

            <div className="summary-section-label mt-3">What happens if you cancel</div>

            <div className="policy-timeline-item primary">
              <div className="d-flex align-items-start gap-2">
                <IoCheckmarkCircle size={18} className="mt-1 flex-shrink-0" style={{ color: '#22c55e' }} />
                <div>
                  <h6 className="mb-1 small fw-bold" style={{ color: '#16a34a' }}>
                    {dateLabel ? `Before ${dateLabel}` : 'Before the deadline'}
                  </h6>
                  <p className="mb-0 small text-muted">
                    Full refund. No cancellation fee.
                  </p>
                </div>
              </div>
            </div>

            <div className="policy-timeline-item secondary">
              <div className="d-flex align-items-start gap-2">
                <IoTimeOutline size={18} className="mt-1 flex-shrink-0" style={{ color: '#dc2626' }} />
                <div>
                  <h6 className="mb-1 small fw-bold" style={{ color: '#dc2626' }}>
                    {dateLabel ? `On or after ${dateLabel}` : 'After the deadline'}
                  </h6>
                  <p className="mb-0 small text-danger fw-semibold">
                    Non refundable
                  </p>
                </div>
              </div>
            </div>

            <div className="policy-alert" style={{ background: '#fff9e6', color: '#7a5c00' }}>
              <IoInformation size={18} className="mt-1 flex-shrink-0" />
              <p className="small mb-0">
                <strong>Tip:</strong> Cancel before the date above to get your money back.
              </p>
            </div>
          </div>
        )
      }

      const sortedPolicies = [...cancellation_policies].sort((a, b) => {
        const hoursA = getPolicyHours(a, travelDate, sessionCode) ?? 0
        const hoursB = getPolicyHours(b, travelDate, sessionCode) ?? 0
        return hoursB - hoursA
      });

      return (
        <div>
          <div className="policy-alert success">
            <IoCheckmarkCircle size={22} className="mt-1 flex-shrink-0" />
            <div>
              <h6>You can cancel this booking</h6>
              <p>See the rules below before you cancel.</p>
            </div>
          </div>

          <div className="summary-section-label mt-3">Cancellation rules</div>

          {sortedPolicies.map((policy, index) => {
            const timeText = formatPolicyTimeText(policy, travelDate, sessionCode);
            const charge = getPolicyCharge(policy, subTotal);

            return (
              <div
                key={index}
                className={`policy-timeline-item ${index === 0 ? 'primary' : 'secondary'}`}
              >
                <div className="d-flex align-items-start gap-2">
                  <IoTimeOutline
                    size={18}
                    className="mt-1 flex-shrink-0"
                    style={{ color: index === 0 ? '#22c55e' : '#6b7280' }}
                  />
                  <div className="flex-grow-1">
                    <div className="d-flex justify-content-between align-items-center mb-1 flex-wrap gap-1">
                      <h6 className="mb-0 small fw-bold" style={{ color: index === 0 ? '#16a34a' : '#374151' }}>
                        {timeText}
                      </h6>
                      {charge.refundText && (
                        <span
                          className="badge"
                          style={{
                            backgroundColor: charge.isFree ? '#dcfce7' : '#fee2e2',
                            color: charge.isFree ? '#16a34a' : '#dc2626',
                            fontSize: '0.72rem',
                          }}
                        >
                          {charge.refundText}
                        </span>
                      )}
                    </div>

                    {charge.refundDescription && (
                      <p className="mb-1 small text-muted">{charge.refundDescription}</p>
                    )}

                    {charge.kind === 'fixed' && charge.refundAmount != null && !charge.isFree && (
                      <div className="mt-1">
                        <strong className="text-danger small">Non refundable</strong>
                      </div>
                    )}

                    {charge.isFree && (
                      <div className="mt-1 small text-success">
                        <strong>✓ Full refund — no fee</strong>
                      </div>
                    )}
                    {charge.isFullCharge && (
                      <div className="mt-1 small text-danger">
                        <strong>⚠ No refund</strong>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          <div className="policy-alert" style={{ background: '#fff9e6', color: '#7a5c00' }}>
            <IoInformation size={18} className="mt-1 flex-shrink-0" />
            <p className="small mb-0">
              <strong>Tip:</strong> Cancel before the deadline to avoid fees.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="policy-alert success">
        <IoCheckmarkCircle size={22} className="mt-1 flex-shrink-0" />
        <div>
          <h6>Free Cancellation</h6>
          <p>This booking can be cancelled free of charge.</p>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.summaryWrap}>
      <div className={styles.stayCard}>
        {activityImage ? (
          <div className={styles.stayMedia}>
            <Image
              src={activityImage}
              alt={activityDetail?.title || 'Activity'}
              fill
              sizes="(max-width: 992px) 100vw, 380px"
              className={styles.stayImage}
            />
          </div>
        ) : null}

        <div className={styles.stayBody}>
          <p className={styles.stayEyebrow}>Your activity</p>
          <h2 className={styles.stayTitle}>{activityDetail?.title || 'Selected activity'}</h2>

          <ul className={styles.stayMeta}>
            {travelDateLabel ? (
              <li className={styles.stayMetaItem}>
                <LuCalendarDays className={styles.stayMetaIcon} aria-hidden="true" />
                <span>{travelDateLabel}</span>
              </li>
            ) : null}

            {optionName ? (
              <li className={styles.stayMetaItem}>
                <LuTicket className={styles.stayMetaIcon} aria-hidden="true" />
                <span>{optionName}</span>
              </li>
            ) : null}

            {languageLabel ? (
              <li className={styles.stayMetaItem}>
                <MdOutlineTranslate className={styles.stayMetaIcon} aria-hidden="true" />
                <span>{languageLabel}</span>
              </li>
            ) : null}

            {guestsText ? (
              <li className={styles.stayMetaItem}>
                <LuUsers className={styles.stayMetaIcon} aria-hidden="true" />
                <span>{guestsText}</span>
              </li>
            ) : null}

            {activityDetail?.duration ? (
              <li className={styles.stayMetaItem}>
                <IoTimerOutline className={styles.stayMetaIcon} aria-hidden="true" />
                <span>{activityDetail.duration}</span>
              </li>
            ) : null}

            {locationLabel ? (
              <li className={styles.stayMetaItem}>
                <MdLocationOn className={styles.stayMetaIcon} aria-hidden="true" />
                <span>{locationLabel}</span>
              </li>
            ) : null}

            {hasCancellationInfo ? (
              <li className={styles.stayMetaItem}>
                <LuShieldCheck className={styles.stayMetaIcon} aria-hidden="true" />
                <span className={styles.stayPolicyText}>
                  {getPolicySummaryContent(
                    activityDetail?.cancellation_policy,
                    resolvedPolicy.cancellation_policies
                  )}
                </span>
                <button
                  type="button"
                  className={styles.policyInfo}
                  onClick={open}
                  aria-label="View cancellation policy"
                >
                  <MdInfoOutline size={16} />
                </button>
              </li>
            ) : null}
          </ul>

          <div className={styles.priceBreak}>
            {selectedPax.length > 0 ? (
              selectedPax.map((pax, index) => {
                const qty = Number(pax.quantity || 0)
                const amount = Number(pax.amount || 0)
                if (qty <= 0) return null
                const label = PAX_LABELS[pax.paxType] || pax.paxType
                const plural = qty > 1 ? (pax.paxType === 'CHILD' ? 'ren' : 's') : ''
                return (
                  <div key={index} className={styles.priceRow}>
                    <span>
                      {label}{plural} × {qty}
                      {formatAgeRange(pax.ageFrom, pax.ageTo) ? ` ${formatAgeRange(pax.ageFrom, pax.ageTo)}` : ''}
                    </span>
                    <strong>
                      <PriceDisplay price={amount * qty} currency={activityDetail.currency} />
                    </strong>
                  </div>
                )
              })
            ) : (
              <>
                {activityDetail?.adults > 0 && (
                  <div className={styles.priceRow}>
                    <span>Adults × {activityDetail.adults}</span>
                    <strong>
                      <PriceDisplay price={Number(activityDetail.price_per_adult) * Number(activityDetail.adults)} currency={activityDetail.currency} />
                    </strong>
                  </div>
                )}
                {activityDetail?.children > 0 && (
                  <div className={styles.priceRow}>
                    <span>Children × {activityDetail.children}</span>
                    <strong>
                      <PriceDisplay price={Number(activityDetail.price_per_child) * Number(activityDetail.children)} currency={activityDetail.currency} />
                    </strong>
                  </div>
                )}
              </>
            )}

            {selectedServices.map((service, index) => {
              const qty = Number(service.quantity || 0)
              const serviceTotal = service.type === 'per_person'
                ? qty * Number(service.price || 0)
                : Number(service.total ?? service.price ?? 0)
              return (
                <div key={`${service.name || 'service'}-${index}`} className={styles.priceRow}>
                  <span>
                    {service.name}
                    {service.type === 'per_person' && qty > 0
                      ? ` (${qty} ${qty === 1 ? 'person' : 'people'})`
                      : ''}
                  </span>
                  <strong>
                    <PriceDisplay price={serviceTotal} currency={activityDetail.currency} />
                  </strong>
                </div>
              )
            })}

            {selectedServices.length > 0 && (
              <div className={styles.priceRow}>
                <span>Services total</span>
                <strong>
                  <PriceDisplay price={servicesTotal} currency={activityDetail.currency} />
                </strong>
              </div>
            )}

            <div className={styles.priceRow}>
              <span>Taxes and fees</span>
              <strong>Included</strong>
            </div>
          </div>

          <div className={styles.payRow}>
            <div>
              <p className={styles.payLabel}>Total to pay</p>
              <p className={styles.payNote}>Taxes and fees included</p>
            </div>
            <p className={styles.payAmount}>
              <PriceDisplay price={subTotal} currency={activityDetail?.currency} />
            </p>
          </div>

          <p className={styles.supportNote}>
            <LuShieldCheck aria-hidden="true" />
            Free 24/7 support on this booking
          </p>
        </div>
      </div>

      {hasCancellationInfo && (
        <Modal
          opened={opened}
          onClose={close}
          title={<strong>Cancellation Policy</strong>}
          size="lg"
          centered
        >
          {renderCancellationPolicy()}
        </Modal>
      )}

      <div className={styles.trustCard}>
        <div className={styles.trustHeader}>
          <LuBadgeCheck className={styles.trustHeaderIcon} aria-hidden="true" />
          <h2 className={styles.trustTitle}>Why book with us</h2>
        </div>

        <ul className={styles.trustList}>
          {[
            {
              icon: <LuTag />,
              title: 'Best price guarantee',
              desc: 'Found it cheaper? We match it.',
            },
            {
              icon: <LuCircleCheck />,
              title: 'Verified partners',
              desc: 'Licensed and insured suppliers only.',
            },
            {
              icon: <LuHeadphones />,
              title: '24/7 support',
              desc: 'Real people before, during and after.',
            },
            {
              icon: <LuShieldCheck />,
              title: 'No hidden fees',
              desc: 'The price you see is the price you pay.',
            },
          ].map((item) => (
            <li key={item.title} className={styles.trustItem}>
              <span className={styles.trustIcon} aria-hidden="true">{item.icon}</span>
              <div>
                <p className={styles.trustItemTitle}>{item.title}</p>
                <p className={styles.trustItemText}>{item.desc}</p>
              </div>
            </li>
          ))}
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
      </div>
    </div>
  )
}
