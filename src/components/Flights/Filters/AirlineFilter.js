'use client'
import React, { useState } from 'react'
import { useFlightList } from '../FlightListingContext';
import FilterOptionRow from './FilterOptionRow';
import './FlightFilters.css';

const INITIAL_VISIBLE = 12;

export default function AirlineFilter() {
    const { selectedAirlines, setSelectedAirlines, airlinesWithCounts, setCurrentPage } = useFlightList();
    const [showAll, setShowAll] = useState(false);

    const getAirlineCodes = (airline) => {
        const codes = (airline.codes?.length ? airline.codes : [airline.code])
            .map((c) => String(c || '').trim().toUpperCase())
            .filter(Boolean);
        return [...new Set(codes)];
    };

    const isAirlineSelected = (airline) => {
        const codes = getAirlineCodes(airline);
        return codes.some((code) => selectedAirlines.includes(code));
    };

    const handleAirlineChange = (airline) => {
        const codes = getAirlineCodes(airline);
        setSelectedAirlines((prev) => {
            const selected = isAirlineSelected(airline);
            if (selected) {
                return prev.filter((a) => !codes.includes(String(a || '').trim().toUpperCase()));
            }
            return [...new Set([...prev, ...codes])];
        });
        setCurrentPage(1);
    };

    const visibleAirlines = showAll
        ? airlinesWithCounts
        : airlinesWithCounts.slice(0, INITIAL_VISIBLE);
    const hasMore = airlinesWithCounts.length > INITIAL_VISIBLE;

    return (
        <div className="flight-filter">
            <p className="flight-filter-section__label">Airlines</p>
            <div className="flight-filter-checkbox-group">
                {visibleAirlines.map((airline) => (
                    <FilterOptionRow
                        key={airline.code || airline.name}
                        label={airline.name || airline.code}
                        count={airline.count}
                        checked={isAirlineSelected(airline)}
                        onChange={() => handleAirlineChange(airline)}
                    />
                ))}
            </div>
            {hasMore && (
                <button
                    type="button"
                    className="flight-filter-more"
                    onClick={() => setShowAll((prev) => !prev)}
                >
                    {showAll ? 'View Less' : `View More (${airlinesWithCounts.length - INITIAL_VISIBLE})`}
                </button>
            )}
        </div>
    )
}
