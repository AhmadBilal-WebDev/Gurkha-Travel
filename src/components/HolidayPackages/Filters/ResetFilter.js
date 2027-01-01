'use client';
import React from 'react'
import { usePackageList } from "../PackageListingContext";
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';

export default function ResetFilter({ setActiveDrawer }) {
    const { resetFilters } = usePackageList();
    const handleReset = () => {
        if (setActiveDrawer) {
            setActiveDrawer(null);
        }
        resetFilters();
    };
    return (
        <div className='hotel-filter-reset'>
            <button type="button" onClick={handleReset} className='hotel-filter-reset__btn'>Reset filters</button>
        </div>
    )
}
