'use client'
import React from 'react'
import { useTransferList } from '../TransferListingContext'
import FilterOptionRow from './FilterOptionRow'
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css'

const capacityRanges = [
  { value: '1-4', label: '1-4 passengers' },
  { value: '5-7', label: '5-7 passengers' },
  { value: '8-12', label: '8-12 passengers' },
  { value: '12+', label: '12+ passengers' },
]

export default function PassengerCapacityFilter() {
  const { passengerCapacity, setPassengerCapacity, filterCounts } = useTransferList();

  const handleCheckboxChange = (value) => {
    if (passengerCapacity.includes(value)) {
      setPassengerCapacity(passengerCapacity.filter((c) => c !== value));
    } else {
      setPassengerCapacity([...passengerCapacity, value]);
    }
  };

  return (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">Passengers</p>
      <div className="hotel-filter-checkbox-group">
        {capacityRanges.map((range) => (
          <FilterOptionRow
            key={range.value}
            checked={passengerCapacity.includes(range.value)}
            onChange={() => handleCheckboxChange(range.value)}
            label={range.label}
            count={filterCounts?.passengerCapacity?.[range.value] ?? 0}
          />
        ))}
      </div>
    </div>
  )
}
