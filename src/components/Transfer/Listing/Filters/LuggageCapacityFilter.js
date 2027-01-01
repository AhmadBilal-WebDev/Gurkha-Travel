'use client'
import React from 'react'
import { useTransferList } from '../TransferListingContext'
import FilterOptionRow from './FilterOptionRow'
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css'

const capacityRanges = [
  { value: '1-2', label: '1-2 bags' },
  { value: '3-4', label: '3-4 bags' },
  { value: '5-6', label: '5-6 bags' },
  { value: '6+', label: '6+ bags' },
]

export default function LuggageCapacityFilter() {
  const { luggageCapacity, setLuggageCapacity, filterCounts } = useTransferList();

  const handleCheckboxChange = (value) => {
    if (luggageCapacity.includes(value)) {
      setLuggageCapacity(luggageCapacity.filter((c) => c !== value));
    } else {
      setLuggageCapacity([...luggageCapacity, value]);
    }
  };

  return (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">Luggage</p>
      <div className="hotel-filter-checkbox-group">
        {capacityRanges.map((range) => (
          <FilterOptionRow
            key={range.value}
            checked={luggageCapacity.includes(range.value)}
            onChange={() => handleCheckboxChange(range.value)}
            label={range.label}
            count={filterCounts?.luggageCapacity?.[range.value] ?? 0}
          />
        ))}
      </div>
    </div>
  )
}
