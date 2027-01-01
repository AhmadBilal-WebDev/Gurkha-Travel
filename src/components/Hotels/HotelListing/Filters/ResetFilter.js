'use client';
import React from 'react'
import { useHotelList } from "../HotelListingContext";
import './HotelFilters.css';

export default function ResetFilter({ setActiveDrawer }) {
    const { resetFilters } = useHotelList();
    const handleReset = () => {
        setActiveDrawer?.(null);
        resetFilters();
    };
    return (
        <div className='hotel-filter-reset'>
            <button type="button" onClick={handleReset} className='hotel-filter-reset__btn'>Reset filters</button>
        </div>
    )
}
