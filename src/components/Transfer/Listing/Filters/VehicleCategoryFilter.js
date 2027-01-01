'use client'
import React from 'react'
import { useTransferList } from '../TransferListingContext'
import FilterOptionRow from './FilterOptionRow'
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css'

export default function VehicleCategoryFilter() {
  const { vehicleCategory, setVehicleCategory, availableCategories, filterCounts } = useTransferList();

  const handleCheckboxChange = (value) => {
    if (vehicleCategory.includes(value)) {
      setVehicleCategory(vehicleCategory.filter((c) => c !== value));
    } else {
      setVehicleCategory([...vehicleCategory, value]);
    }
  };

  if (!availableCategories?.length) return null;

  return (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">Vehicle type</p>
      <div className="hotel-filter-checkbox-group">
        {availableCategories.filter(Boolean).map((category) => (
          <FilterOptionRow
            key={category}
            checked={vehicleCategory.includes(category)}
            onChange={() => handleCheckboxChange(category)}
            label={category?.charAt(0).toUpperCase() + category?.slice(1)}
            count={filterCounts?.vehicleCategory?.[category] ?? 0}
          />
        ))}
      </div>
    </div>
  )
}
