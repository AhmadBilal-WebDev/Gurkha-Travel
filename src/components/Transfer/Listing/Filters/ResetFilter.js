'use client'
import React from 'react'
import { useTransferList } from '../TransferListingContext'
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css'

export default function ResetFilter({ setActiveDrawer }) {
    const { resetFilters } = useTransferList();

    const handleReset = () => {
        resetFilters();
        setActiveDrawer?.(null);
    };

    return (
        <div className='hotel-filter-reset'>
            <button type="button" onClick={handleReset} className='hotel-filter-reset__btn'>
                Reset filters
            </button>
        </div>
    );
}
