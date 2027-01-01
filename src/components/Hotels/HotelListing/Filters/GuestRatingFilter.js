'use client'
import React from 'react'
import { useHotelList } from '../HotelListingContext'
import { GUEST_RATING_OPTIONS } from '@/util/hotelListingHelpers'
import FilterOptionRow from './FilterOptionRow'
import './HotelFilters.css'

export default function GuestRatingFilter({ wrapSection = false }) {
  const {
    showGuestRating,
    guestRating,
    setGuestRating,
    guestRatingCounts,
  } = useHotelList()

  if (!showGuestRating) return null

  const handleChange = (value) => {
    if (guestRating.includes(value)) {
      setGuestRating(guestRating.filter((rating) => rating !== value))
    } else {
      setGuestRating([...guestRating, value])
    }
  }

  const content = (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">Guest rating</p>
      <div className="hotel-filter-checkbox-group">
        {GUEST_RATING_OPTIONS.map((option) => (
          <FilterOptionRow
            key={option.value}
            checked={guestRating.includes(option.value)}
            onChange={() => handleChange(option.value)}
            label={option.label}
            count={guestRatingCounts?.[option.value] ?? 0}
          />
        ))}
      </div>
    </div>
  )

  if (wrapSection) {
    return <div className="hotel-filter-sidebar__section">{content}</div>
  }

  return content
}
