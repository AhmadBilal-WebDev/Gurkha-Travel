'use client'

import React from 'react'
import { useTransferList } from './TransferListingContext'
import styles from './TransferResultsHeader.module.css'

const SORT_TABS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price-asc', label: 'Lowest price' },
  { value: 'price-desc', label: 'Highest price' },
]

function getPlaceLabel(location) {
  const value = String(location || '').trim()
  if (!value) return ''
  return value.split(',')[0].trim()
}

function getTripLabel(type) {
  const value = String(type || 'one-way').trim().toLowerCase()
  if (value === 'return') return 'Return'
  if (value === 'all-round') return 'All-round'
  return 'One-way'
}

export default function TransferResultsHeader({ searchParams }) {
  const { totalTransfers, sort, setSort } = useTransferList()
  const total = Number(totalTransfers) || 0
  const destination = getPlaceLabel(
    searchParams?.dropoffLocation || searchParams?.pickupLocation
  )
  const tripLabel = getTripLabel(searchParams?.transferType)
  const title = destination
    ? `${total} transfer${total !== 1 ? 's' : ''} to ${destination}`
    : `${total} transfer${total !== 1 ? 's' : ''} found`

  return (
    <div className={styles.head}>
      <div className={styles.copy}>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.subtitle}>{tripLabel} · fixed price per vehicle . Vat & taxes included</p>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Sort transfers">
        {SORT_TABS.map((tab) => {
          const active = sort === tab.value
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              className={`${styles.tab}${active ? ` ${styles.tabActive}` : ''}`}
              onClick={() => setSort(tab.value)}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
