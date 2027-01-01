'use client'

import React from 'react'
import { HiArrowRight } from 'react-icons/hi2'
import { IoShieldCheckmarkOutline } from 'react-icons/io5'
import { LuBadgeCheck, LuShield } from 'react-icons/lu'
import { CiHeart } from 'react-icons/ci'
import PriceDisplay from '@/components/Currency/PriceDisplay'
import styles from './BookingSummary.module.css'

const pluralize = (name, qty) => {
  if (qty <= 1) return name
  if (name === 'child') return 'children'
  if (name.endsWith('s')) return name
  return `${name}s`
}

export default function BookingSummary({ summary, onContinue }) {
  const [isContinuing, setIsContinuing] = React.useState(false)
  const lines = summary?.lines || []
  const serviceLines = summary?.serviceLines || []
  const hasSelection = Boolean(summary?.optionTitle || lines.length || serviceLines.length)
  const isLoading = Boolean(isContinuing || summary?.isNavigating)

  React.useEffect(() => {
    if (!summary?.isNavigating) setIsContinuing(false)
  }, [summary?.isNavigating])

  const handleContinue = () => {
    if (!summary?.canContinue || isLoading) return
    setIsContinuing(true)
    onContinue?.()
  }
  const metaParts = [
    summary?.dateText,
    summary?.timeText ? `starts ${summary.timeText}` : '',
    summary?.travellerCount
      ? `${summary.travellerCount} traveller${summary.travellerCount > 1 ? 's' : ''}`
      : '',
    summary?.languageText,
  ].filter(Boolean)

  return (
    <div className={styles.summary}>
      <h3 className={styles.title}>Your booking</h3>

      {hasSelection ? (
        <div className={styles.selectionCard}>
          {summary?.optionTitle && <p className={styles.optionTitle}>{summary.optionTitle}</p>}
          {metaParts.length > 0 && <p className={styles.optionMeta}>{metaParts.join(' · ')}</p>}
        </div>
      ) : (
        <p className={styles.emptyText}>
          {summary?.emptyMessage || 'Select a date and tickets to see your booking summary.'}
        </p>
      )}

      {(lines.length > 0 || serviceLines.length > 0) && (
        <div className={styles.lines}>
          {lines.map((line) => (
            <div key={line.id} className={styles.line}>
              <span className={styles.lineLabel}>
                {line.qty} {pluralize(line.name, line.qty)} ×{' '}
                <PriceDisplay price={line.unitPrice} currency={summary.currency} />
              </span>
              <span className={styles.lineValue}>
                <PriceDisplay price={line.total} currency={summary.currency} />
              </span>
            </div>
          ))}
          {serviceLines.map((line) => (
            <div key={line.id} className={styles.line}>
              <span className={styles.lineLabel}>
                {line.name}
                {line.detail ? ` ${line.detail}` : ''}
              </span>
              <span className={styles.lineValue}>
                <PriceDisplay price={line.total} currency={summary.currency} />
              </span>
            </div>
          ))}
        </div>
      )}

      <div className={styles.totalRow}>
        <span>Total price</span>
        <strong>
          <PriceDisplay price={summary?.total || 0} currency={summary?.currency} />
        </strong>
      </div>

      <button
        type="button"
        className={`${styles.continueBtn}${isLoading ? ` ${styles.continueBtnLoading}` : ''}`}
        onClick={handleContinue}
        disabled={!summary?.canContinue || isLoading}
        aria-busy={isLoading}
      >
        {isLoading ? (
          <>
            <span className={`spinner-border spinner-border-sm ${styles.continueSpinner}`} role="status" aria-hidden="true" />
            <span className="visually-hidden">Loading...</span>
          </>
        ) : (
          <>
            Continue
            <HiArrowRight size={18} aria-hidden="true" />
          </>
        )}
      </button>

      {summary?.freeCancellation && (
        <p className={styles.secureNote}>
          <IoShieldCheckmarkOutline size={16} aria-hidden="true" />
          Free cancellation available
        </p>
      )}

      <div className={styles.trustList}>
        <div className={styles.trustItem}>
          <LuShield size={18} className={styles.trustIcon} aria-hidden="true" />
          <div>
            <p className={styles.trustTitle}>Best Price Guarantee</p>
            <p className={styles.trustText}>Find it cheaper, we&apos;ll match it</p>
          </div>
        </div>
        <div className={styles.trustItem}>
          <CiHeart size={20} className={styles.trustIcon} aria-hidden="true" />
          <div>
            <p className={styles.trustTitle}>24/7 Support</p>
            <p className={styles.trustText}>We&apos;re here before, during &amp; after</p>
          </div>
        </div>
        <div className={styles.trustItem}>
          <LuBadgeCheck size={18} className={styles.trustIcon} aria-hidden="true" />
          <div>
            <p className={styles.trustTitle}>Verified Operator</p>
            <p className={styles.trustText}>Licensed &amp; insured experiences</p>
          </div>
        </div>
      </div>
    </div>
  )
}
