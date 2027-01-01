'use client'
import React from 'react'
import { usePackageList } from '../PackageListingContext'
import FilterOptionRow from '@/components/Hotels/HotelListing/Filters/FilterOptionRow'
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css'

const STAR_OPTIONS = [
  { value: 5, label: '5 stars' },
  { value: 4, label: '4 stars' },
  { value: 3, label: '3 stars' },
  { value: 2, label: '2 stars' },
  { value: 1, label: '1 star' },
  { value: 0, label: 'Other' },
]

export default function StarFilter() {
  const { star, setStar } = usePackageList();

  const handleCheckboxChange = (value) => {
    if (star.includes(value)) {
      setStar(star.filter((s) => s !== value));
    } else {
      setStar([...star, value]);
    }
  };

  return (
    <div className="hotel-filter">
      <p className='hotel-filter-section__label'>Star rating</p>
      <div className="hotel-filter-checkbox-group">
        {STAR_OPTIONS.map((option) => (
          <FilterOptionRow
            key={option.value}
            checked={star.includes(option.value)}
            onChange={() => handleCheckboxChange(option.value)}
            label={option.label}
          />
        ))}
      </div>
    </div>
  )
}
