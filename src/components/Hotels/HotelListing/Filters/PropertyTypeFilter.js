'use client'
import React from 'react'
import { useHotelList } from '../HotelListingContext'
import FilterOptionRow from './FilterOptionRow'
import './HotelFilters.css'

export default function PropertyTypeFilter({ wrapSection = false }) {
  const {
    showPropertyType,
    availablePropertyTypes,
    propertyType,
    setPropertyType,
    propertyTypeCounts,
  } = useHotelList()

  if (!showPropertyType) return null

  const handleChange = (value) => {
    if (propertyType.includes(value)) {
      setPropertyType(propertyType.filter((type) => type !== value))
    } else {
      setPropertyType([...propertyType, value])
    }
  }

  const content = (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">Property type</p>
      <div className="hotel-filter-checkbox-group">
        {availablePropertyTypes.map((type) => (
          <FilterOptionRow
            key={type}
            checked={propertyType.includes(type)}
            onChange={() => handleChange(type)}
            label={type}
            count={propertyTypeCounts?.[type] ?? 0}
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
