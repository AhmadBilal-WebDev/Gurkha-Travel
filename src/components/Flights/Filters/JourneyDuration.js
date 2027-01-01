'use client'
import React from 'react'
import { RangeSlider } from '@mantine/core';
import { useFlightList } from '../FlightListingContext';
import './FlightFilters.css';

export default function JourneyDuration() {
    const { durationRange, setDurationRange, minDuration, maxDuration, setCurrentPage } = useFlightList();

    const handleDurationChange = (value) => {
        setDurationRange(value);
        setCurrentPage(1);
    };

    const formatDuration = (minutes) => {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours}h ${mins}m`;
    };

    return (
        <div className="flight-filter">
            <p className="flight-filter-section__label">Journey Duration</p>
            <RangeSlider
                className="flight-filter-slider"
                value={durationRange}
                onChange={handleDurationChange}
                color="#1a7a3c"
                min={minDuration}
                max={maxDuration}
                step={1}
                minRange={1}
                label={null}
            />
            <div className="flight-filter-range-ends">
                <span>{formatDuration(durationRange[0])}</span>
                <span>{formatDuration(durationRange[1])}</span>
            </div>
        </div>
    )
}
