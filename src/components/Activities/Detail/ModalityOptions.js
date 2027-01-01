'use client'
import React, { useMemo, useState, useEffect } from 'react'
import moment from 'moment'
import { BiCalendarCheck } from 'react-icons/bi'
import { IoCheckmarkCircleOutline, IoCheckmark, IoInformationCircleOutline } from 'react-icons/io5'
import { FiClock, FiGlobe } from 'react-icons/fi'
import PriceDisplay from '@/components/Currency/PriceDisplay'
import { getActivityCancellationDisplay } from '@/util/activityCancellation'
import styles from './ModalityOptions.module.css'

const PAX_LABELS = {
  ADULT: 'Adult',
  CHILD: 'Child',
  SENIOR: 'Senior',
  INFANT: 'Infant',
}

function formatSessionLabel(codeOrName) {
  if (!codeOrName) return ''
  const parsed = moment(codeOrName, ['HH:mm', 'H:mm', 'hh:mm A'], true)
  return parsed.isValid() ? parsed.format('hh:mm A') : codeOrName
}

function formatDuration(duration) {
  if (!duration?.value) return null
  const value = duration.value
  if (duration.metric == null || duration.metric === '') return String(value)
  const metric = String(duration.metric).toLowerCase()
  if (metric === 'null' || metric === 'undefined') return String(value)
  if (metric.includes('day')) return `${value} day${value > 1 ? 's' : ''}`
  if (metric.includes('hour')) return `${value} hour${value > 1 ? 's' : ''}`
  if (metric.includes('min')) return `${value} min`
  return `${value} ${duration.metric}`
}

function getRateDetails(modality) {
  return modality?.rates?.[0]?.rate_details || []
}

function getRateDetailsForSession(modality, sessionCode = null) {
  const details = getRateDetails(modality)
  if (!details.length) return []
  if (!sessionCode) return details
  return details.filter((detail) =>
    (detail.sessions || []).some((s) => s.code === sessionCode)
  )
}

function getLanguagesForSession(modality, sessionCode = null) {
  const map = new Map()
  getRateDetailsForSession(modality, sessionCode).forEach((detail) => {
    ;(detail.languages || []).forEach((lang) => {
      if (lang?.code && !map.has(lang.code)) {
        map.set(lang.code, lang)
      }
    })
  })
  // Fallback to modality-level languages if rate details have none
  if (map.size === 0) {
    ;(modality?.languages || []).forEach((lang) => {
      if (lang?.code && !map.has(lang.code)) {
        map.set(lang.code, lang)
      }
    })
  }
  return Array.from(map.values())
}

function getRateDetail(modality, sessionCode = null, languageCode = null) {
  const sessionDetails = getRateDetailsForSession(modality, sessionCode)
  const details = sessionDetails.length ? sessionDetails : getRateDetails(modality)
  if (!details.length) return null

  if (languageCode) {
    const byLang = details.find((detail) =>
      (detail.languages || []).some((l) => l.code === languageCode)
    )
    if (byLang) return byLang

    // Rate with no languages listed can still match when only one option
    const noLang = details.find((detail) => !(detail.languages || []).length)
    if (noLang && details.length === 1) return noLang
  }

  return details[0]
}


function getPaxAmounts(modality, sessionCode = null, languageCode = null) {
  const fromRate = getRateDetail(modality, sessionCode, languageCode)?.pax_amounts
  if (fromRate?.length) return fromRate
  return modality?.amounts_from || []
}

function getFromAmount(modality, sessionCode = null, languageCode = null) {
  // If no language chosen, pick cheapest adult/from across language rates for this session
  if (!languageCode && sessionCode) {
    const details = getRateDetailsForSession(modality, sessionCode)
    if (details.length > 1) {
      let cheapest = null
      details.forEach((detail) => {
        const amounts = detail.pax_amounts || []
        const adult =
          amounts.find((a) => a.paxType === 'ADULT') ||
          amounts.find((a) => a.paxType === 'SENIOR') ||
          amounts.find((a) => Number(a.amount) > 0) ||
          amounts[0]
        if (
          adult?.amount != null &&
          (cheapest === null || Number(adult.amount) < Number(cheapest.amount))
        ) {
          cheapest = adult
        }
      })
      if (cheapest) return cheapest
    }
  }

  const amounts = getPaxAmounts(modality, sessionCode, languageCode)
  if (!amounts.length) return null

  const adult = amounts.find((a) => a.paxType === 'ADULT')
  if (adult) return adult

  const senior = amounts.find((a) => a.paxType === 'SENIOR')
  if (senior) return senior

  const paid = amounts.filter((a) => Number(a.amount) > 0)
  if (paid.length) {
    return paid.reduce((cheapest, a) =>
      Number(a.amount) < Number(cheapest.amount) ? a : cheapest
    )
  }

  return amounts[0]
}

function getAdultAmount(modality, sessionCode = null, languageCode = null) {
  return getFromAmount(modality, sessionCode, languageCode)
}

function getModalitySessions(modality) {
  const map = new Map()
  ;(modality?.sessions || []).forEach((s) => {
    if (s?.code && !map.has(s.code)) map.set(s.code, s)
  })
  getRateDetails(modality).forEach((detail) => {
    ;(detail.sessions || []).forEach((s) => {
      if (s?.code && !map.has(s.code)) map.set(s.code, s)
    })
  })
  return Array.from(map.values()).sort((a, b) => String(a.code).localeCompare(String(b.code)))
}

function formatAgeRange(ageFrom, ageTo) {
  if (ageFrom == null && ageTo == null) return ''
  const to = ageTo != null && ageTo >= 999 ? '99+' : ageTo
  if (ageFrom != null && to != null) return `age ${ageFrom}–${to}`
  if (ageFrom != null) return `age ${ageFrom}+`
  return ''
}

function getPaxKey(pax) {
  return `${pax.paxType}_${pax.ageFrom ?? 'x'}_${pax.ageTo ?? 'x'}`
}

export default function ModalityOptions({
  modalities = [],
  currency,
  onProceed,
  selectedDate,
  maxPeople = 12,
  minPeople = 1,
  cancellationPolicy = null,
  servicesExtraTotal = 0,
  selectedServices = [],
  onSummaryChange,
  continueRef,
}) {
  const [selectedTime, setSelectedTime] = useState(null)
  const [selectedCode, setSelectedCode] = useState(null)
  const [selectedLanguage, setSelectedLanguage] = useState(null)
  const [quantities, setQuantities] = useState({})
  const [isNavigating, setIsNavigating] = useState(false)

  const allSessions = useMemo(() => {
    const map = new Map()
    modalities.forEach((m) => {
      getModalitySessions(m).forEach((s) => {
        if (s?.code && !map.has(s.code)) {
          map.set(s.code, s)
        }
      })
    })
    return Array.from(map.values()).sort((a, b) => String(a.code).localeCompare(String(b.code)))
  }, [modalities])

  useEffect(() => {
    if (allSessions.length && !selectedTime) {
      setSelectedTime(allSessions[0].code)
    }
  }, [allSessions, selectedTime])

  // Show all modalities in list — each option has its own session/time
  const lowestPrice = useMemo(() => {
    let min = null
    modalities.forEach((m) => {
      const sessions = getModalitySessions(m)
      const sessionCode = sessions[0]?.code || null
      const from = getFromAmount(m, sessionCode)
      const amount = Number(from?.amount)
      if (Number.isFinite(amount) && (min === null || amount < min)) {
        min = amount
      }
    })
    return min
  }, [modalities])

  const selectedModality = useMemo(
    () => modalities.find((m) => m.code === selectedCode) || null,
    [modalities, selectedCode]
  )

  // Top-level activity cancellation_policy only — never from modality rates
  // Shared from+amount logic (no time_duration / hours)
  const cancellationDisplay = useMemo(() => {
    const display = getActivityCancellationDisplay(cancellationPolicy)
    if (display.kind !== 'free') {
      return { kind: 'non-refundable' }
    }
    return {
      kind: 'free',
      deadlineLabel: display.deadline
        ? display.deadline.format('MMMM D')
        : display.deadlineLabel,
    }
  }, [cancellationPolicy])

  const modalitySessions = useMemo(
    () => (selectedModality ? getModalitySessions(selectedModality) : []),
    [selectedModality]
  )

  const availableLanguages = useMemo(() => {
    if (!selectedModality) return []
    return getLanguagesForSession(selectedModality, selectedTime)
  }, [selectedModality, selectedTime])

  // Keep selected language valid for current modality + session
  useEffect(() => {
    if (!selectedModality) {
      setSelectedLanguage(null)
      return
    }
    const langs = getLanguagesForSession(selectedModality, selectedTime)
    if (!langs.length) {
      setSelectedLanguage(null)
      return
    }
    const stillValid = langs.some((l) => l.code === selectedLanguage)
    if (!stillValid) {
      setSelectedLanguage(langs[0].code)
    }
  }, [selectedModality, selectedTime])

  const activePaxAmounts = useMemo(() => {
    if (!selectedModality) return []
    return getPaxAmounts(selectedModality, selectedTime, selectedLanguage)
  }, [selectedModality, selectedTime, selectedLanguage])

  const activeRateDetail = useMemo(() => {
    if (!selectedModality) return null
    return getRateDetail(selectedModality, selectedTime, selectedLanguage)
  }, [selectedModality, selectedTime, selectedLanguage])

  useEffect(() => {
    if (!selectedModality) return
    const initial = {}
    getPaxAmounts(selectedModality, selectedTime, selectedLanguage).forEach((pax) => {
      initial[getPaxKey(pax)] = pax.paxType === 'ADULT' ? 1 : 0
    })
    setQuantities(initial)

    const sessions = getModalitySessions(selectedModality)
    const stillValid = sessions.some((s) => s.code === selectedTime)
    if (!stillValid && sessions[0]?.code) {
      setSelectedTime(sessions[0].code)
    }
  }, [selectedModality])

  // Keep quantity keys in sync when session/language rates change
  useEffect(() => {
    if (!selectedModality) return
    setQuantities((prev) => {
      const next = {}
      getPaxAmounts(selectedModality, selectedTime, selectedLanguage).forEach((pax) => {
        const key = getPaxKey(pax)
        if (pax.paxType === 'ADULT') {
          next[key] = Math.max(1, prev[key] || 1)
        } else {
          next[key] = prev[key] || 0
        }
      })
      return next
    })
  }, [selectedModality, selectedTime, selectedLanguage])

  const totalAmount = useMemo(() => {
    if (!selectedModality) return 0
    return activePaxAmounts.reduce((sum, pax) => {
      const qty = quantities[getPaxKey(pax)] || 0
      return sum + qty * Number(pax.amount || 0)
    }, 0)
  }, [selectedModality, activePaxAmounts, quantities])

  const totalTickets = useMemo(
    () => Object.values(quantities).reduce((sum, q) => sum + (q || 0), 0),
    [quantities]
  )

  const handleQtyChange = (paxKey, delta, paxType) => {
    setQuantities((prev) => {
      const currentTotal = Object.values(prev).reduce((sum, q) => sum + (q || 0), 0)
      const min = paxType === 'ADULT' ? 1 : 0
      const current = prev[paxKey] || 0

      if (delta > 0 && currentTotal >= maxPeople) {
        return prev
      }

      const next = Math.max(min, current + delta)
      return { ...prev, [paxKey]: next }
    })
  }

  const handleSelect = (modality) => {
    setSelectedCode(modality.code)
    const sessions = getModalitySessions(modality)
    const nextTime = sessions[0]?.code || null
    setSelectedTime(nextTime)
    const langs = getLanguagesForSession(modality, nextTime)
    setSelectedLanguage(langs[0]?.code || null)
  }

  const handleChangeSelection = () => {
    setSelectedCode(null)
    setSelectedLanguage(null)
    setQuantities({})
  }

  const getOptionMeta = (modality, sessionCode = null, languageCode = null) => {
    const sessionLangs = getLanguagesForSession(modality, sessionCode)
    const langs = languageCode
      ? sessionLangs.filter((l) => l.code === languageCode).map((l) => l.description).filter(Boolean)
      : sessionLangs.map((l) => l.description).filter(Boolean)
    const sessions = getModalitySessions(modality)
    const sessionLabel = sessionCode
      ? formatSessionLabel(sessions.find((s) => s.code === sessionCode)?.name || sessionCode)
      : sessions.map((s) => formatSessionLabel(s.name || s.code)).join(', ')
    return { langs, sessionLabel, duration: formatDuration(modality.duration) }
  }

  const canProceed =
    Boolean(selectedModality) &&
    totalTickets >= minPeople &&
    totalTickets <= maxPeople &&
    (modalitySessions.length === 0 || Boolean(selectedTime)) &&
    (availableLanguages.length === 0 || Boolean(selectedLanguage))

  useEffect(() => {
    const lines = selectedModality
      ? activePaxAmounts
          .map((pax) => {
            const qty = quantities[getPaxKey(pax)] || 0
            if (qty <= 0) return null
            const unitPrice = Number(pax.amount || 0)
            const label = (PAX_LABELS[pax.paxType] || pax.paxType || 'ticket').toLowerCase()
            return {
              id: getPaxKey(pax),
              qty,
              name: label,
              unitPrice,
              total: qty * unitPrice,
            }
          })
          .filter(Boolean)
      : []

    const serviceLines = (selectedServices || []).map((service, index) => {
      const serviceTotal = service.type === 'per_person'
        ? service.quantity * Number(service.price)
        : Number(service.total)
      return {
        id: `service-${index}-${service.name}`,
        name: service.name,
        detail: service.type === 'per_person' && Number(service.quantity) > 0
          ? `(${service.quantity} ${Number(service.quantity) === 1 ? 'person' : 'people'})`
          : '',
        total: serviceTotal,
      }
    })

    const sessionLabel = selectedTime
      ? formatSessionLabel(
          modalitySessions.find((s) => s.code === selectedTime)?.name || selectedTime
        )
      : ''
    const languageLabel = selectedLanguage
      ? availableLanguages.find((l) => l.code === selectedLanguage)?.description || selectedLanguage
      : ''

    onSummaryChange?.({
      optionTitle: selectedModality?.name || '',
      dateText: selectedDate ? moment(selectedDate).format('ddd DD MMM') : '',
      timeText: sessionLabel,
      travellerCount: selectedModality ? totalTickets : 0,
      languageText: languageLabel,
      lines,
      serviceLines,
      total: Number(totalAmount || 0) + Number(servicesExtraTotal || 0),
      currency,
      canContinue: canProceed,
      isNavigating,
      emptyMessage: selectedDate
        ? 'Select an option and tickets to see your booking summary.'
        : 'Select a date, option and tickets to see your booking summary.',
      freeCancellation: cancellationDisplay.kind === 'free',
    })

    if (continueRef) {
      continueRef.current = () => {
        if (!canProceed || isNavigating) return
        handleNext()
      }
    }
  }, [
    selectedModality,
    activePaxAmounts,
    quantities,
    selectedServices,
    selectedTime,
    selectedLanguage,
    modalitySessions,
    availableLanguages,
    selectedDate,
    totalTickets,
    totalAmount,
    servicesExtraTotal,
    currency,
    canProceed,
    cancellationDisplay.kind,
    isNavigating,
    onSummaryChange,
    continueRef,
  ])

  const handleNext = () => {
    if (isNavigating) return
    if (!selectedModality || totalTickets < minPeople) return
    if (modalitySessions.length > 0 && !selectedTime) return
    if (totalTickets > maxPeople) return
    if (availableLanguages.length > 0 && !selectedLanguage) return

    const rateDetail =
      activeRateDetail || getRateDetail(selectedModality, selectedTime, selectedLanguage)
    const paxAmounts = activePaxAmounts
    const languageObj =
      availableLanguages.find((l) => l.code === selectedLanguage) ||
      rateDetail?.languages?.[0] ||
      selectedModality.languages?.[0] ||
      null

    let adults = 0
    let children = 0
    let pricePerAdult = null
    let pricePerChild = null
    const selectedPax = []

    paxAmounts.forEach((pax) => {
      const qty = quantities[getPaxKey(pax)] || 0
      if (qty > 0) {
        selectedPax.push({ ...pax, quantity: qty })
      }
      if (pax.paxType === 'ADULT') {
        adults += qty
        if (pricePerAdult == null) pricePerAdult = pax.amount
      } else if (pax.paxType === 'CHILD' || pax.paxType === 'INFANT') {
        children += qty
        if (qty > 0 && pricePerChild == null) pricePerChild = pax.amount
      }
    })

    setIsNavigating(true)
    onProceed?.({
      modality: selectedModality,
      rate_key: rateDetail?.rate_key,
      session: selectedTime,
      language: languageObj,
      quantities: { ...quantities },
      selected_pax: selectedPax,
      adults,
      children,
      participants_total: totalAmount,
      price_per_adult: pricePerAdult,
      price_per_child: pricePerChild,
      cancellation_policies: cancellationPolicy?.cancellation_policies || [],
      duration: selectedModality.duration,
    })
  }

  const renderCancellation = () => {
    if (cancellationDisplay.kind !== 'free') {
      return (
        <div className={styles.cancelBlock}>
          <BiCalendarCheck size={20} className={styles.cancelIcon} />
          <div>
            <p className={styles.cancelTitle}>Non refundable</p>
            <p className={styles.cancelText}>This activity is non refundable.</p>
          </div>
        </div>
      )
    }

    return (
      <div className={styles.cancelBlock}>
        <BiCalendarCheck size={20} className={styles.cancelIcon} />
        <div>
          <p className={styles.cancelTitle}>Free cancellation available</p>
          <p className={styles.cancelText}>
            Cancel for free before {cancellationDisplay.deadlineLabel} for a full refund
          </p>
        </div>
      </div>
    )
  }

  const renderSummary = (modality, sessionCode = null, languageCode = null) => {
    const duration = formatDuration(modality.duration)
    const sessionLangs = getLanguagesForSession(modality, sessionCode)
    const langs = languageCode
      ? sessionLangs
          .filter((l) => l.code === languageCode)
          .map((l) => l.description)
          .filter(Boolean)
      : sessionLangs.map((l) => l.description).filter(Boolean)
    const sessions = getModalitySessions(modality)
    const sessionLabel = sessionCode
      ? formatSessionLabel(
          sessions.find((s) => s.code === sessionCode)?.name || sessionCode
        )
      : sessions.map((s) => formatSessionLabel(s.name || s.code)).join(', ')

    const parts = []
    if (duration) parts.push(`Duration: ${duration}`)
    if (sessionLabel) parts.push(`Start: ${sessionLabel}`)
    if (langs.length) parts.push(`Language: ${langs.join(', ')}`)

    const summary = parts.join(' · ') || modality.name

    return (
      <div className={styles.detailRow}>
        <IoCheckmarkCircleOutline size={20} className={styles.detailIcon} />
        <p className={styles.detailText}>{summary}</p>
      </div>
    )
  }

  if (!modalities?.length) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.emptyState}>No activity options available.</div>
      </div>
    )
  }

  const renderSelectedDetails = () => (
    <div className={styles.selectedPanel}>
      <div className={styles.selectedInfoRow}>
        {renderCancellation()}
        {renderSummary(selectedModality, selectedTime, selectedLanguage)}
      </div>

      {(modalitySessions.length > 0 || availableLanguages.length > 0) && (
        <div className={styles.choiceRow}>
          {modalitySessions.length > 0 && (
            <div className={styles.choiceGroup}>
              <div className={styles.fieldLabel}>Select time</div>
              <div className={styles.timePills}>
                {modalitySessions.map((session) => (
                  <button
                    key={session.code}
                    type="button"
                    className={`${styles.timePill} ${
                      selectedTime === session.code ? styles.timePillActive : ''
                    }`}
                    onClick={() => setSelectedTime(session.code)}
                  >
                    {formatSessionLabel(session.name || session.code)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {availableLanguages.length > 0 && (
            <div className={styles.choiceGroup}>
              <div className={styles.fieldLabel}>Select language</div>
              <div className={styles.timePills}>
                {availableLanguages.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    className={`${styles.timePill} ${
                      selectedLanguage === lang.code ? styles.timePillActive : ''
                    }`}
                    onClick={() => setSelectedLanguage(lang.code)}
                  >
                    {lang.description || lang.code}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <h3 className={styles.ticketsTitle}>3. Tickets</h3>
      <p className={styles.ticketHint}>
        {minPeople} to {maxPeople} travellers per booking
      </p>
      <div className={styles.ticketList}>
        {activePaxAmounts.map((pax) => {
          const paxKey = getPaxKey(pax)
          const qty = quantities[paxKey] || 0
          const minQty = pax.paxType === 'ADULT' ? 1 : 0
          const atMax = totalTickets >= maxPeople
          const ageLabel = formatAgeRange(pax.ageFrom, pax.ageTo)
          return (
            <div key={paxKey} className={styles.ticketRow}>
              <div className={styles.ticketInfo}>
                <p className={styles.ticketLabel}>
                  {PAX_LABELS[pax.paxType] || pax.paxType}
                </p>
                <p className={styles.ticketPrice}>
                  {ageLabel ? `${ageLabel} · ` : ''}
                  {Number(pax.amount) > 0 ? (
                    <PriceDisplay price={pax.amount} currency={currency} />
                  ) : (
                    'Free'
                  )}
                </p>
              </div>
              <div className={styles.qtyBox}>
                <button
                  type="button"
                  className={styles.qtyBtn}
                  onClick={() => handleQtyChange(paxKey, -1, pax.paxType)}
                  disabled={qty <= minQty}
                  aria-label={`Decrease ${paxKey}`}
                >
                  −
                </button>
                <span className={styles.qtyValue}>{qty}</span>
                <button
                  type="button"
                  className={styles.qtyBtn}
                  onClick={() => handleQtyChange(paxKey, 1, pax.paxType)}
                  disabled={atMax}
                  aria-label={`Increase ${paxKey}`}
                >
                  +
                </button>
              </div>
            </div>
          )
        })}
      </div>
      {totalTickets >= maxPeople && (
        <p className={styles.maxReachedNote}>
          Maximum of {maxPeople} travellers reached.
        </p>
      )}

      <div className={styles.footer}>
        <div>
          {Number(servicesExtraTotal) > 0 && (
            <p className={styles.servicesTotalLine}>
              Additional Services{' '}
              <PriceDisplay price={Number(servicesExtraTotal)} currency={currency} />
            </p>
          )}
          <p className={styles.totalLabel}>
            Total{' '}
            <PriceDisplay
              price={Number(totalAmount || 0) + Number(servicesExtraTotal || 0)}
              currency={currency}
            />
          </p>
          <div className={styles.taxesNote}>Includes taxes and fees</div>
        </div>
        <button
          type="button"
          className={`${styles.nextBtn} ${isNavigating ? styles.nextBtnLoading : ''}`}
          onClick={handleNext}
          disabled={
            isNavigating ||
            totalTickets < minPeople ||
            (modalitySessions.length > 0 && !selectedTime) ||
            (availableLanguages.length > 0 && !selectedLanguage)
          }
        >
          {isNavigating ? (
            <>
              <span
                className={`spinner-border spinner-border-sm ${styles.nextBtnSpinner}`}
                role="status"
                aria-hidden="true"
              />
              <span className="visually-hidden">Loading...</span>
            </>
          ) : (
            'Next'
          )}
        </button>
      </div>
    </div>
  )

  const renderOptionCard = (modality) => {
    const isSelected = selectedCode === modality.code
    const modalitySession = isSelected
      ? selectedTime
      : getModalitySessions(modality)[0]?.code || null
    const fromPrice = getFromAmount(modality, modalitySession, isSelected ? selectedLanguage : null)
    const meta = getOptionMeta(modality, modalitySession, isSelected ? selectedLanguage : null)
    const cancelLabel = cancellationDisplay.kind === 'free' ? 'Free cancellation' : 'Non refundable'

    return (
      <div
        key={modality.code}
        className={`${styles.card} ${isSelected ? styles.cardSelected : ''}`}
      >
        <div className={styles.cardHeaderRow}>
          <div className={styles.optionMain}>
            <h5 className={styles.cardTitle}>{modality.name}</h5>
            <div className={styles.optionMeta}>
              {meta.sessionLabel && (
                <span className={styles.metaItem}>
                  <FiClock />
                  Starts {meta.sessionLabel}
                </span>
              )}
              {meta.langs.length > 0 && (
                <span className={styles.metaItem}>
                  <FiGlobe />
                  {meta.langs.join(', ')}
                </span>
              )}
              <span className={styles.metaItem}>
                <IoInformationCircleOutline />
                {cancelLabel}
              </span>
              {meta.duration && (
                <span className={styles.metaItem}>
                  Duration: {meta.duration}
                </span>
              )}
            </div>
          </div>
          <div className={styles.optionAside}>
            <div className={styles.optionPrice}>
              <PriceDisplay price={fromPrice?.amount || 0} currency={currency} />
            </div>
            <div className={styles.taxesNote}>per adult</div>
            <button
              type="button"
              className={`${styles.selectBtn} ${isSelected ? styles.selectBtnSelected : ''}`}
              onClick={() => (isSelected ? handleChangeSelection() : handleSelect(modality))}
            >
              {isSelected ? (
                <>
                  <IoCheckmark size={16} />
                  Selected
                </>
              ) : (
                'Select'
              )}
            </button>
          </div>
        </div>
        {isSelected && renderSelectedDetails()}
      </div>
    )
  }

  return (
    <div className={styles.wrapper}>
      {lowestPrice != null && (
        <p className={styles.lowestPriceNote}>
          The lowest price (
          <strong>
            <PriceDisplay price={lowestPrice} currency={currency} />
          </strong>
          )
          {selectedDate
            ? ` is available on ${moment(selectedDate).format('MMM D')}`
            : ' is shown below'}
        </p>
      )}

      <div className={styles.cardList}>
        {modalities.length === 0 ? (
          <div className={styles.emptyState}>No options available.</div>
        ) : (
          modalities.map((modality) => renderOptionCard(modality))
        )}
      </div>
    </div>
  )
}
