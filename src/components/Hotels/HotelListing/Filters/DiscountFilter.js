'use client'
import React from 'react'
import { useHotelList } from '../HotelListingContext'
import FilterOptionRow from './FilterOptionRow'
import './HotelFilters.css'

export default function DiscountFilter({ wrapSection = false }) {
  const {
    showDiscountFilter,
    discountOnly,
    setDiscountOnly,
    discountCount,
  } = useHotelList()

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
