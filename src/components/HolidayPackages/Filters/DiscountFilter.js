'use client'
import React from 'react'
import { usePackageList } from '../PackageListingContext'
import FilterOptionRow from '@/components/Hotels/HotelListing/Filters/FilterOptionRow'
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css'

export default function DiscountFilter({ wrapSection = false }) {
  const {
    showDiscountFilter,
    discountOnly,
    setDiscountOnly,
    discountCount,
  } = usePackageList()

  if (!showDiscountFilter) return null

  const content = (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">Discount</p>
      <div className="hotel-filter-checkbox-group">
        <FilterOptionRow
          checked={discountOnly}
          onChange={() => setDiscountOnly(!discountOnly)}
          label="Discount deals"
          count={discountCount ?? 0}
        />
      </div>
    </div>
  )

  if (wrapSection) {
    return <div className="hotel-filter-sidebar__section">{content}</div>
  }

  return content
}
