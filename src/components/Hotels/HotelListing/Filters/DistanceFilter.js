'use client'
import React from 'react'
import { useHotelList } from '../HotelListingContext'
import FilterOptionRow from './FilterOptionRow'
import './HotelFilters.css'

const DISTANCE_OPTIONS = [
  { value: '0-500', label: '0 – 500 m' },
  { value: '500-1000', label: '500 m – 1 km' },
  { value: '1000-2000', label: '1 – 2 km' },
  { value: '2000+', label: 'More than 2 km' },
]

export default function DistanceFilter({ wrapSection = false }) {
  const {
    showDistance,
    distances,
    setDistances,
    distanceCounts,
    distanceFilterTitle,
  } = useHotelList()

  if (!showDistance) return null

  const handleChange = (value) => {
    if (distances.includes(value)) {
      setDistances(distances.filter((d) => d !== value))
    } else {
      setDistances([...distances, value])
    }
  }

  const content = (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">{distanceFilterTitle}</p>
      <div className="hotel-filter-checkbox-group">
        {DISTANCE_OPTIONS.map((option) => (
          <FilterOptionRow
            key={option.value}
            checked={distances.includes(option.value)}
            onChange={() => handleChange(option.value)}
            label={option.label}
            count={distanceCounts?.[option.value] ?? 0}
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
