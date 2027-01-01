'use client'
import React from 'react'
import { useTransferList } from '../TransferListingContext'
import FilterOptionRow from './FilterOptionRow'
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css'

export default function TransmissionFilter() {
  const { transmissionType, setTransmissionType, availableTransmissions, filterCounts } = useTransferList();

  const handleCheckboxChange = (value) => {
    if (transmissionType.includes(value)) {
      setTransmissionType(transmissionType.filter((t) => t !== value));
    } else {
      setTransmissionType([...transmissionType, value]);
    }
  };

  if (!availableTransmissions?.length) return null;

  return (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">Transmission</p>
      <div className="hotel-filter-checkbox-group">
        {availableTransmissions.map((transmission) => (
          <FilterOptionRow
            key={transmission}
            checked={transmissionType.includes(transmission)}
            onChange={() => handleCheckboxChange(transmission)}
            label={transmission}
            count={filterCounts?.transmissionType?.[transmission] ?? 0}
          />
        ))}
      </div>
    </div>
  )
}
