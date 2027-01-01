'use client'
import React from 'react'
import { useFlightList } from '../FlightListingContext';
import './FlightFilters.css';

export default function ResetFilter({ setActiveDrawer }) {
    const { resetFilters } = useFlightList();
    const handleReset = () => {
        setActiveDrawer?.(null);
        resetFilters();
    };
    return (
        <div className="flight-filter-reset">
            <button type="button" onClick={handleReset} className="flight-filter-reset__btn">
                Reset filters
            </button>
        </div>
    )
}
